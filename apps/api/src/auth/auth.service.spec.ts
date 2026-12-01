import { AuditoriaService } from "../auditoria/auditoria.service";
import { JwtService } from "@nestjs/jwt";
import { Prisma } from "@prisma/client";
import * as bcrypt from "bcrypt";
import { AuthService } from "./auth.service";
import { PrismaService } from "../common/prisma/prisma.service";
import { AuthenticatedUser } from "./jwt-payload.interface";
import { AppException } from "../common/exceptions/app-exception";
import { MfaService } from "./mfa/mfa.service";
import { EmailService } from "../common/email/email.service";
import { NotificationsService } from "../notifications/notifications.service";
import { VERSAO_DOS_TERMOS } from "./versao-dos-termos";

// bcrypt's native binding exports non-configurable properties, so
// jest.spyOn(bcrypt, "compare") fails with "Cannot redefine property".
// Wrapping the real implementation in jest.fn() via jest.mock keeps actual
// hashing/comparison behavior (needed by the other tests below) while still
// letting us assert on call counts.
jest.mock("bcrypt", () => {
  const actual = jest.requireActual("bcrypt");
  return { ...actual, compare: jest.fn(actual.compare) };
});

// Redis em memória para o par guardado da renovação (carência entre requisições paralelas).
const mockRedisDaRenovacao = new Map<string, string>();
jest.mock("../common/queue/redis-connection", () => ({
  criaConexaoRedis: () => ({
    get: async (chave: string) => mockRedisDaRenovacao.get(chave) ?? null,
    set: async (chave: string, valor: string) => void mockRedisDaRenovacao.set(chave, valor),
    quit: async () => undefined,
  }),
}));

type MockPrisma = {
  user: Record<string, jest.Mock>;
  organization: Record<string, jest.Mock>;
  membership: Record<string, jest.Mock>;
  refreshToken: Record<string, jest.Mock>;
  passwordResetToken: Record<string, jest.Mock>;
  emailChangeToken: Record<string, jest.Mock>;
  sessao: Record<string, jest.Mock>;
  userMfa: Record<string, jest.Mock>;
  $transaction: jest.Mock;
};

function buildPrismaMock(): MockPrisma {
  const tx = {
    organization: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn() },
    user: { create: jest.fn() },
    membership: { create: jest.fn() },
  };

  return {
    user: { findUnique: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
    organization: { findUnique: jest.fn() },
    membership: { create: jest.fn(), findUnique: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
    refreshToken: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    passwordResetToken: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    emailChangeToken: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn(), deleteMany: jest.fn() },
    // Toda emissão de token abre ou continua uma sessão.
    sessao: {
      create: jest.fn().mockResolvedValue({ id: "sessao-1" }),
      update: jest.fn().mockResolvedValue({ id: "sessao-1" }),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      findUnique: jest.fn(),
    },
    userMfa: { findUnique: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn(async (arg: unknown) => {
      if (typeof arg === "function") {
        return arg(tx);
      }
      return Promise.all(arg as Promise<unknown>[]);
    }),
  };
}

describe("AuthService", () => {
  let prisma: MockPrisma;
  let jwt: JwtService;
  let service: AuthService;
  let email: { enfileirar: jest.Mock };
  let mfa: { confereSegundoFator: jest.Mock; desativar: jest.Mock };
  let auditoria: { registra: jest.Mock; registraParaAPessoa: jest.Mock; registraSemEsperar: jest.Mock };
  let notificacoes: { notificar: jest.Mock };

  beforeEach(() => {
    mockRedisDaRenovacao.clear();
    process.env.JWT_SECRET = "test-secret";
    prisma = buildPrismaMock();
    jwt = new JwtService({ secret: "test-secret" });
    email = { enfileirar: jest.fn().mockResolvedValue(undefined) };
    mfa = { confereSegundoFator: jest.fn().mockResolvedValue(true), desativar: jest.fn() };
    auditoria = {
      registra: jest.fn().mockResolvedValue(undefined),
      registraParaAPessoa: jest.fn().mockResolvedValue(undefined),
      registraSemEsperar: jest.fn(),
    };
    notificacoes = { notificar: jest.fn().mockResolvedValue(undefined) };
    service = new AuthService(
      prisma as unknown as PrismaService,
      jwt,
      email as unknown as EmailService,
      mfa as unknown as MfaService,
      auditoria as unknown as AuditoriaService,
      notificacoes as unknown as NotificationsService,
    );
  });

  describe("register", () => {
    it("creates an organization, a user, and an OWNER membership, then returns tokens", async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      const criaUsuario = jest.fn().mockResolvedValue({ id: "user-1" });

      prisma.$transaction.mockImplementationOnce(async (callback: (tx: unknown) => unknown) => {
        const txStub = {
          organization: {
            findUnique: jest.fn().mockResolvedValue(null),
            create: jest.fn().mockResolvedValue({ id: "org-1", slug: "acme" }),
          },
          user: { create: criaUsuario },
          membership: {
            create: jest.fn().mockResolvedValue({ organizationId: "org-1", userId: "user-1", role: "OWNER" }),
          },
        };
        return callback(txStub);
      });

      const result = await service.register({
        name: "Ana",
        email: "ana@example.com",
        password: "password123",
        organizationName: "Acme",
      });

      expect(result.accessToken).toEqual(expect.any(String));
      expect(result.refreshToken).toEqual(expect.any(String));
      expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
      // Cadastro nunca vira operador da plataforma: só o convite da equipe faz isso.
      expect(criaUsuario).toHaveBeenCalledWith({ data: expect.objectContaining({ platformRole: null }) });
    });

    it("grava quando e qual versão dos termos a pessoa aceitou", async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      const criaUsuario = jest.fn().mockResolvedValue({ id: "user-1" });
      prisma.$transaction.mockImplementationOnce(async (callback: (tx: unknown) => unknown) =>
        callback({
          organization: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({ id: "org-1", slug: "acme" }) },
          user: { create: criaUsuario },
          membership: { create: jest.fn().mockResolvedValue({ organizationId: "org-1", userId: "user-1", role: "OWNER" }) },
        }),
      );

      await service.register({ name: "Ana", email: "ana@example.com", password: "password123", organizationName: "Acme", aceitaOsTermos: true });

      expect(criaUsuario).toHaveBeenCalledWith({
        data: expect.objectContaining({ termosAceitosEm: expect.any(Date), versaoDosTermos: VERSAO_DOS_TERMOS }),
      });
    });

    /** Uma transação de cadastro que dá certo, para os testes do aviso. */
    function cadastroDaCerto() {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.$transaction.mockImplementationOnce(async (callback: (tx: unknown) => unknown) =>
        callback({
          organization: {
            findUnique: jest.fn().mockResolvedValue(null),
            create: jest.fn().mockResolvedValue({ id: "org-nova", slug: "acme" }),
          },
          user: { create: jest.fn().mockResolvedValue({ id: "user-1" }) },
          membership: {
            create: jest.fn().mockResolvedValue({ organizationId: "org-nova", userId: "user-1", role: "OWNER" }),
          },
        }),
      );
    }

    it("avisa a equipe no sino e o dono por e-mail", async () => {
      cadastroDaCerto();
      prisma.membership.findMany.mockResolvedValue([
        { organizationId: "org-equipe", user: { email: "dono@timeless.test", name: "Dono" } },
      ]);

      await service.register({ name: "Ana", email: "ana@example.com", password: "password123", organizationName: "Acme" });

      expect(notificacoes.notificar).toHaveBeenCalledWith(
        expect.objectContaining({ type: "conta.nova", organizationId: "org-equipe", title: "Nova conta cadastrada: Acme" }),
      );
      expect(email.enfileirar).toHaveBeenCalledWith(
        expect.objectContaining({ para: "dono@timeless.test", assunto: "Nova conta na plataforma: Acme" }),
      );
      const mensagem = email.enfileirar.mock.calls[0][0] as { texto: string };
      expect(mensagem.texto).toContain("ana@example.com");
      expect(mensagem.texto).toContain("/clientes/org-nova");
    });

    it("se o aviso falhar, o cadastro acontece do mesmo jeito", async () => {
      cadastroDaCerto();
      prisma.membership.findMany.mockRejectedValue(new Error("banco fora"));

      const result = await service.register({ name: "Ana", email: "ana@example.com", password: "password123", organizationName: "Acme" });

      expect(result.accessToken).toEqual(expect.any(String));
      expect(notificacoes.notificar).not.toHaveBeenCalled();
    });

    it("rejects registration when the e-mail is already in use", async () => {
      prisma.user.findUnique.mockResolvedValue({ id: "existing-user" });

      await expect(
        service.register({
          name: "Ana",
          email: "ana@example.com",
          password: "password123",
          organizationName: "Acme",
        }),
      ).rejects.toThrow(AppException);
    });

    it("converts a race-condition unique-constraint violation into a clean 409 instead of a raw 500", async () => {
      // The pre-check (findUnique) and the transaction's create() are not
      // atomic, so two concurrent identical requests can both pass the
      // pre-check and then collide on the DB's unique constraint.
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
          code: "P2002",
          clientVersion: "test",
        }),
      );

      await expect(
        service.register({
          name: "Ana",
          email: "ana@example.com",
          password: "password123",
          organizationName: "Acme",
        }),
      ).rejects.toMatchObject({ response: { code: "EMAIL_ALREADY_IN_USE" } });
    });
  });

  describe("login", () => {
    it("rejects an unknown e-mail without revealing whether the account exists", async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.login({ email: "nobody@example.com", password: "whatever" })).rejects.toMatchObject({
        response: { code: "INVALID_CREDENTIALS" },
      });
    });

    it("still pays the bcrypt cost for an unknown e-mail (no timing side-channel to enumerate accounts)", async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      const compareMock = bcrypt.compare as unknown as jest.Mock;
      compareMock.mockClear();

      await expect(service.login({ email: "nobody@example.com", password: "whatever" })).rejects.toBeInstanceOf(
        AppException,
      );

      // Unknown-user and wrong-password paths must do the same amount of
      // work; a short-circuit that skips bcrypt.compare for unknown users
      // makes the two cases distinguishable by response time.
      expect(compareMock).toHaveBeenCalledTimes(1);
    });

    it("recusa uma conta desativada, pagando o mesmo custo de bcrypt", async () => {
      const passwordHash = await bcrypt.hash("senha-certa", 4);
      prisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        passwordHash,
        deletedAt: new Date(),
        memberships: [{ organizationId: "org-1", role: "OWNER" }],
      });
      const compareMock = bcrypt.compare as unknown as jest.Mock;
      compareMock.mockClear();

      // Mesma resposta de e-mail inexistente, e depois do mesmo trabalho:
      // separar as duas transformaria o login num verificador de quem já teve
      // conta aqui.
      await expect(service.login({ email: "ana@example.com", password: "senha-certa" })).rejects.toMatchObject({
        response: { code: "INVALID_CREDENTIALS" },
      });
      expect(compareMock).toHaveBeenCalledTimes(1);
    });

    it("pede ao banco só os vínculos de organização que não foram apagadas", async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.login({ email: "ana@example.com", password: "x" })).rejects.toBeInstanceOf(AppException);

      // Sem este filtro, entrar dava certo e a sessão morria logo depois em
      // `getSession`, que confere isto: login aceito e tela dizendo "sessão
      // inválida", sem nada explicando por quê.
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: "ana@example.com" },
        include: {
          memberships: { where: { organization: { deletedAt: null } } },
          mfa: { select: { confirmadoEm: true } },
        },
      });
    });

    it("rejects a wrong password", async () => {
      const passwordHash = await bcrypt.hash("correct-password", 4);
      prisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        passwordHash,
        memberships: [{ organizationId: "org-1", role: "OWNER" }],
      });

      await expect(service.login({ email: "ana@example.com", password: "wrong-password" })).rejects.toMatchObject({
        response: { code: "INVALID_CREDENTIALS" },
      });
    });

    it("issues a token pair for correct credentials", async () => {
      const passwordHash = await bcrypt.hash("correct-password", 4);
      prisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        passwordHash,
        memberships: [{ organizationId: "org-1", role: "OWNER" }],
      });

      const result = await service.login({ email: "ana@example.com", password: "correct-password" });
      // Sem segundo fator configurado, o login devolve a sessão direto.
      expect(result).not.toHaveProperty("mfaObrigatorio");
      const tokens = result as { accessToken: string; refreshToken: string };
      expect(tokens.accessToken).toEqual(expect.any(String));

      const payload = jwt.decode(tokens.accessToken) as { organizationId: string };
      expect(payload.organizationId).toBe("org-1");
    });

    it("rejects a user with no organization membership", async () => {
      const passwordHash = await bcrypt.hash("correct-password", 4);
      prisma.user.findUnique.mockResolvedValue({ id: "user-1", passwordHash, memberships: [] });

      await expect(service.login({ email: "ana@example.com", password: "correct-password" })).rejects.toMatchObject({
        response: { code: "NO_ORGANIZATION" },
      });
    });
  });

  describe("recuperação de senha", () => {
    async function pedirRecuperacao() {
      prisma.user.findFirst.mockResolvedValue({ id: "user-1", name: "Ana", email: "ana@x.com" });
      prisma.passwordResetToken.create.mockResolvedValue({});
      return service.forgotPassword({ email: "ana@x.com" });
    }

    /*
      A regressão mais grave da revisão.

      O token voltava dentro da resposta quando `NODE_ENV !== "production"`, e
      a imagem de produção não definia essa variável. Ou seja: esta rota
      pública entregava um token válido para qualquer e-mail existente, o que
      é tomada de conta. O atalho não existe mais em ambiente nenhum.
    */
    it("nunca devolve o token na resposta", async () => {
      const original = process.env.NODE_ENV;
      for (const ambiente of ["development", "production", "prod", undefined]) {
        if (ambiente === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = ambiente;

        expect(await pedirRecuperacao()).toEqual({
          message: "Se o e-mail existir, enviaremos instruções de recuperação.",
        });
      }
      process.env.NODE_ENV = original;
    });

    it("manda o e-mail com um endereço que abre a tela de redefinir", async () => {
      process.env.WEB_APP_URL = "https://app.exemplo.com";

      await pedirRecuperacao();

      expect(email.enfileirar).toHaveBeenCalledWith(
        expect.objectContaining({ para: "ana@x.com", assunto: "Redefinir sua senha" }),
      );
      const enviado = email.enfileirar.mock.calls[0][0] as { texto: string };
      expect(enviado.texto).toContain("https://app.exemplo.com/redefinir-senha?token=");
    });

    it("não manda nada, e responde igual, para um e-mail que não existe", async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      const resposta = await service.forgotPassword({ email: "ninguem@x.com" });

      // A resposta idêntica é o que impede a rota de virar um verificador de
      // quem tem conta aqui.
      expect(resposta.message).toContain("Se o e-mail existir");
      expect(email.enfileirar).not.toHaveBeenCalled();
    });

    it("procura só contas ativas", async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      await service.forgotPassword({ email: "ana@x.com" });

      // Uma conta desativada não recupera a si mesma de volta para dentro.
      expect(prisma.user.findFirst).toHaveBeenCalledWith({
        where: { email: "ana@x.com", deletedAt: null },
      });
    });
  });

  describe("trocar o e-mail de acesso", () => {
    const bcrypt = jest.requireActual("bcrypt") as typeof import("bcrypt");

    const quem = (over: Partial<AuthenticatedUser> = {}): AuthenticatedUser => ({
      userId: "user-1",
      organizationId: "org-1",
      role: "OWNER",
      impersonating: false,
      ...over,
    });

    const dono = {
      id: "user-1",
      name: "Ana",
      email: "antigo@x.com",
      passwordHash: bcrypt.hashSync("senha-atual", 4),
      deletedAt: null,
    };

    beforeEach(() => {
      // A primeira consulta é o dono da sessão; a segunda confere se o
      // endereço pedido já está ocupado.
      prisma.user.findUnique.mockResolvedValueOnce(dono).mockResolvedValueOnce(null);
    });

    describe("pedido", () => {
      /*
        A regressão que motivou a confirmação.

        A troca valia na hora, então um erro de digitação virava o login: a
        pessoa não conseguia mais entrar, e a recuperação de senha ia para uma
        caixa que não existe.
      */
      it("não troca nada ainda, só registra o pedido", async () => {
        await service.changeEmail(quem(), { currentPassword: "senha-atual", newEmail: "novo@x.com" });

        expect(prisma.user.update).not.toHaveBeenCalled();
        expect(prisma.emailChangeToken.create).toHaveBeenCalledWith({
          data: expect.objectContaining({ userId: "user-1", newEmail: "novo@x.com" }),
        });
      });

      it("manda o link de confirmação para o endereço NOVO", async () => {
        process.env.WEB_APP_URL = "https://app.exemplo.com";

        await service.changeEmail(quem(), { currentPassword: "senha-atual", newEmail: "novo@x.com" });

        expect(email.enfileirar).toHaveBeenCalledWith(
          expect.objectContaining({ para: "novo@x.com", assunto: "Confirme seu novo e-mail" }),
        );
        const enviado = email.enfileirar.mock.calls[0][0] as { texto: string };
        expect(enviado.texto).toContain("https://app.exemplo.com/confirmar-email?token=");
      });

      it("cancela um pedido anterior ainda não confirmado", async () => {
        await service.changeEmail(quem(), { currentPassword: "senha-atual", newEmail: "novo@x.com" });

        // Dois links válidos ao mesmo tempo deixariam o mais antigo utilizável
        // depois por quem quer que o tenha recebido.
        expect(prisma.emailChangeToken.deleteMany).toHaveBeenCalledWith({
          where: { userId: "user-1", usedAt: null },
        });
      });

      it("continua exigindo a senha atual", async () => {
        await expect(
          service.changeEmail(quem(), { currentPassword: "chute", newEmail: "novo@x.com" }),
        ).rejects.toThrow("Senha atual incorreta.");

        // A confirmação prova que o endereço existe, não que quem pediu é o
        // dono da conta. As duas coisas continuam sendo necessárias.
        expect(prisma.emailChangeToken.create).not.toHaveBeenCalled();
        expect(email.enfileirar).not.toHaveBeenCalled();
      });

      it("recusa um endereço já em uso, sem confirmar que ele existe", async () => {
        prisma.user.findUnique.mockReset();
        prisma.user.findUnique.mockResolvedValueOnce(dono).mockResolvedValueOnce({ id: "outro" });

        await expect(
          service.changeEmail(quem(), { currentPassword: "senha-atual", newEmail: "ocupado@x.com" }),
        ).rejects.toThrow("Não foi possível usar este e-mail.");
        expect(email.enfileirar).not.toHaveBeenCalled();
      });

      it("recusa de dentro de uma visita de suporte", async () => {
        await expect(
          service.changeEmail(quem({ impersonating: true }), {
            currentPassword: "senha-atual",
            newEmail: "novo@x.com",
          }),
        ).rejects.toThrow("Não é possível alterar credenciais durante um acesso de suporte.");
      });
    });

    describe("confirmação", () => {
      function pedidoPendente(over: Record<string, unknown> = {}) {
        return {
          id: "tok-1",
          userId: "user-1",
          newEmail: "novo@x.com",
          usedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
          user: { ...dono },
          ...over,
        };
      }

      it("aplica o endereço novo e derruba as outras sessões", async () => {
        prisma.emailChangeToken.findUnique.mockResolvedValue(pedidoPendente());

        await service.confirmEmail("token-cru");

        expect(prisma.user.update).toHaveBeenCalledWith({
          where: { id: "user-1" },
          data: { email: "novo@x.com" },
        });
        // Se a troca foi feita por quem não devia, é aqui que ele perde os
        // acessos que já tinha abertos.
        expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
          where: { userId: "user-1", revokedAt: null },
          data: { revokedAt: expect.any(Date) },
        });
      });

      it("avisa o endereço ANTIGO, e só depois de confirmado", async () => {
        prisma.emailChangeToken.findUnique.mockResolvedValue(pedidoPendente());

        await service.confirmEmail("token-cru");

        // Mandar para o novo avisaria justamente quem fez a troca, que já
        // sabe. O antigo é o único canal que ainda alcança o dono legítimo.
        expect(email.enfileirar).toHaveBeenCalledWith(
          expect.objectContaining({
            para: "antigo@x.com",
            assunto: "O e-mail de acesso da sua conta foi alterado",
          }),
        );
      });

      it("recusa um link já usado", async () => {
        prisma.emailChangeToken.findUnique.mockResolvedValue(pedidoPendente({ usedAt: new Date() }));

        await expect(service.confirmEmail("token-cru")).rejects.toThrow("inválido ou expirado");
        expect(prisma.user.update).not.toHaveBeenCalled();
      });

      it("recusa um link vencido", async () => {
        prisma.emailChangeToken.findUnique.mockResolvedValue(
          pedidoPendente({ expiresAt: new Date(Date.now() - 1000) }),
        );

        await expect(service.confirmEmail("token-cru")).rejects.toThrow("inválido ou expirado");
      });

      it("recusa um link desconhecido", async () => {
        prisma.emailChangeToken.findUnique.mockResolvedValue(null);

        await expect(service.confirmEmail("token-inventado")).rejects.toThrow("inválido ou expirado");
      });

      it("recusa quando o endereço foi tomado entre o pedido e a confirmação", async () => {
        prisma.emailChangeToken.findUnique.mockResolvedValue(pedidoPendente());
        prisma.$transaction.mockRejectedValueOnce(
          new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
            code: "P2002",
            clientVersion: "test",
          }),
        );

        // A conferência no pedido é só cortesia: a garantia é a restrição
        // única do banco, e a janela entre pedir e confirmar é de um dia.
        await expect(service.confirmEmail("token-cru")).rejects.toThrow("Não foi possível usar este e-mail.");
        expect(email.enfileirar).not.toHaveBeenCalled();
      });
    });
  });

  describe("logout / refresh", () => {
    /** Um token de renovação que passa por todas as conferências anteriores ao papel. */
    async function tokenValido(claims: Record<string, unknown>) {
      const token = await jwt.signAsync(claims, { expiresIn: "7d" });
      prisma.refreshToken.findUnique.mockResolvedValue({ id: "rt-1", revokedAt: null, expiresAt: new Date(Date.now() + 60_000) });
      prisma.refreshToken.update.mockResolvedValue({});
      return token;
    }

    function papelDoToken(accessToken: string): string {
      return (jwt.decode(accessToken) as { role: string }).role;
    }

    it("rejects reusing a refresh token after it has been revoked", async () => {
      prisma.refreshToken.findUnique.mockResolvedValue(null);

      await expect(service.refresh("some-revoked-token")).rejects.toMatchObject({
        response: { code: "INVALID_REFRESH_TOKEN" },
      });
    });

    /*
      A regressão que motivou ler o papel do banco.

      Renovar remontava o token a partir do papel do token anterior, então
      rebaixar alguém não surtia efeito nenhum enquanto a sessão dela seguisse
      viva: renovava sozinha a cada quinze minutos, sempre como dono, por até
      sete dias.
    */
    it("renova com o papel que está no banco, não com o que estava no token", async () => {
      const token = await tokenValido({ sub: "user-1", organizationId: "org-1", role: "OWNER" });
      prisma.membership.findUnique.mockResolvedValue({ role: "MEMBER", user: { deletedAt: null } });

      const tokens = await service.refresh(token);

      expect(papelDoToken(tokens.accessToken)).toBe("MEMBER");
    });

    it("recusa renovar a sessão de quem não está mais na organização", async () => {
      const token = await tokenValido({ sub: "user-1", organizationId: "org-1", role: "OWNER" });
      prisma.membership.findUnique.mockResolvedValue(null);

      await expect(service.refresh(token)).rejects.toMatchObject({
        response: { code: "INVALID_REFRESH_TOKEN" },
      });
    });

    it("recusa renovar a sessão de uma conta desativada", async () => {
      const token = await tokenValido({ sub: "user-1", organizationId: "org-1", role: "OWNER" });
      prisma.membership.findUnique.mockResolvedValue({ role: "OWNER", user: { deletedAt: new Date() } });

      await expect(service.refresh(token)).rejects.toMatchObject({
        response: { code: "INVALID_REFRESH_TOKEN" },
      });
    });

    it("recusa renovar uma visita de suporte de quem deixou de ser operador", async () => {
      const token = await tokenValido({
        sub: "admin-1",
        organizationId: "org-1",
        role: "OWNER",
        impersonating: true,
        impersonationExpiresAt: Math.floor(Date.now() / 1000) + 600,
      });
      // Revogar o acesso de um operador não pode esperar a visita dele acabar.
      prisma.user.findUnique.mockResolvedValue({ platformRole: null, deletedAt: null });

      await expect(service.refresh(token)).rejects.toMatchObject({
        response: { code: "INVALID_REFRESH_TOKEN" },
      });
    });

    it("mantém a visita de suporte de quem ainda é operador, sem procurar vínculo", async () => {
      const expiresAt = Math.floor(Date.now() / 1000) + 600;
      const token = await tokenValido({
        sub: "admin-1",
        organizationId: "org-1",
        role: "OWNER",
        impersonating: true,
        impersonationExpiresAt: expiresAt,
      });
      prisma.user.findUnique.mockResolvedValue({ platformRole: "ADMIN", deletedAt: null });

      const tokens = await service.refresh(token);

      // O operador não tem vínculo com a organização do cliente: procurar um
      // acabaria expulsando justamente quem entrou para dar suporte.
      expect(prisma.membership.findUnique).not.toHaveBeenCalled();
      const renovado = jwt.decode(tokens.accessToken) as { impersonating: boolean; impersonationExpiresAt: number };
      expect(renovado.impersonating).toBe(true);
      // O prazo é carregado adiante, nunca reiniciado.
      expect(renovado.impersonationExpiresAt).toBe(expiresAt);
    });
  });

  describe("trocar a própria senha", () => {
    const bcrypt = jest.requireActual("bcrypt") as typeof import("bcrypt");

    const quem = (over: Partial<AuthenticatedUser> = {}): AuthenticatedUser => ({
      userId: "user-1",
      organizationId: "org-1",
      role: "OWNER",
      impersonating: false,
      ...over,
    });

    function usuarioComSenha(senha: string) {
      return { id: "user-1", name: "Ana", email: "ana@x.com", passwordHash: bcrypt.hashSync(senha, 4), deletedAt: null };
    }

    it("recusa quando a senha atual está errada", async () => {
      prisma.user.findUnique.mockResolvedValue(usuarioComSenha("senha-certa"));

      await expect(
        service.changePassword(quem(), { currentPassword: "chute", newPassword: "outra-senha-boa" }),
      ).rejects.toThrow("Senha atual incorreta.");
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it("recusa repetir a senha que já está em uso", async () => {
      prisma.user.findUnique.mockResolvedValue(usuarioComSenha("senha-atual"));

      await expect(
        service.changePassword(quem(), { currentPassword: "senha-atual", newPassword: "senha-atual" }),
      ).rejects.toThrow("A nova senha precisa ser diferente da atual.");
    });

    it("derruba as outras sessões e devolve um par novo de tokens", async () => {
      prisma.user.findUnique.mockResolvedValue(usuarioComSenha("senha-atual"));

      const tokens = await service.changePassword(quem(), {
        currentPassword: "senha-atual",
        newPassword: "senha-nova-boa",
      });

      // Derrubar as outras sessões é o ponto de trocar a senha quando se
      // desconfia de alguém; o par novo evita que quem trocou seja expulso
      // pela própria ação.
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: "user-1", revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      expect(tokens.accessToken).toEqual(expect.any(String));
      expect(tokens.refreshToken).toEqual(expect.any(String));
    });

    it("avisa por e-mail que a senha mudou", async () => {
      prisma.user.findUnique.mockResolvedValue(usuarioComSenha("senha-atual"));

      await service.changePassword(quem(), { currentPassword: "senha-atual", newPassword: "senha-nova-boa" });

      // O aviso não é para quem trocou, que já sabe: é para quem NÃO trocou.
      // É assim que a pessoa descobre no mesmo dia que perdeu a conta.
      expect(email.enfileirar).toHaveBeenCalledWith(
        expect.objectContaining({ para: "ana@x.com", assunto: "Sua senha foi alterada" }),
      );
    });

    it("recusa durante um acesso de suporte", async () => {
      prisma.user.findUnique.mockResolvedValue(usuarioComSenha("senha-atual"));

      // Numa impersonação a senha atual conhecida é a do operador, não a do
      // cliente: sem esta trava, entrar para dar suporte permitiria assumir a
      // conta.
      await expect(
        service.changePassword(quem({ impersonating: true }), {
          currentPassword: "senha-atual",
          newPassword: "senha-nova-boa",
        }),
      ).rejects.toThrow("Não é possível alterar credenciais durante um acesso de suporte.");
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it("não revela que o e-mail novo já pertence a alguém", async () => {
      prisma.user.findUnique.mockResolvedValue(usuarioComSenha("senha-atual"));
      prisma.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
          code: "P2002",
          clientVersion: "test",
        }),
      );

      // "Já existe conta com este e-mail" transformaria esta rota num
      // verificador de quem tem conta no produto.
      await expect(
        service.changeEmail(quem(), { currentPassword: "senha-atual", newEmail: "outra@x.com" }),
      ).rejects.toThrow("Não foi possível usar este e-mail.");
    });
  });

  describe("aparelho lembrado depois do segundo fator", () => {
    const confirmadoEm = new Date("2026-11-20T10:00:00Z");

    async function usuarioComFator() {
      const passwordHash = await bcrypt.hash("correct-password", 4);
      prisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        passwordHash,
        memberships: [{ organizationId: "org-1", role: "OWNER" }],
        mfa: { confirmadoEm },
      });
      prisma.userMfa.findUnique.mockResolvedValue({ confirmadoEm });
    }

    it("completar o segundo fator devolve o token do aparelho, e o próximo login do dia não pede código", async () => {
      await usuarioComFator();
      const desafio = await jwt.signAsync({ sub: "user-1", organizationId: "org-1", role: "OWNER", proposito: "mfa" });

      const completo = await service.completarLogin(desafio, "123456");
      expect(completo.dispositivoConfiavel).toEqual(expect.any(String));

      const login = await service.login({ email: "ana@example.com", password: "correct-password", dispositivoConfiavel: completo.dispositivoConfiavel });
      expect(login).not.toHaveProperty("mfaObrigatorio");
      expect(login).toHaveProperty("accessToken");
    });

    it("token de aparelho não serve como token de acesso, nem de outro usuário, nem depois de refazer o fator", async () => {
      await usuarioComFator();
      const desafio = await jwt.signAsync({ sub: "user-1", organizationId: "org-1", role: "OWNER", proposito: "mfa" });
      const { dispositivoConfiavel } = await service.completarLogin(desafio, "123456");

      // Assinado com outro segredo: a conferência do token de acesso o recusa.
      await expect(jwt.verifyAsync(dispositivoConfiavel!)).rejects.toThrow();

      // Fator refeito depois: o aparelho lembrado deixa de valer.
      prisma.user.findUnique.mockResolvedValue({
        id: "user-1",
        passwordHash: await bcrypt.hash("correct-password", 4),
        memberships: [{ organizationId: "org-1", role: "OWNER" }],
        mfa: { confirmadoEm: new Date("2026-12-01T10:00:00Z") },
      });
      await expect(
        service.login({ email: "ana@example.com", password: "correct-password", dispositivoConfiavel }),
      ).resolves.toHaveProperty("mfaObrigatorio", true);

      // Outro usuário com o mesmo token: pede código.
      prisma.user.findUnique.mockResolvedValue({
        id: "user-2",
        passwordHash: await bcrypt.hash("correct-password", 4),
        memberships: [{ organizationId: "org-1", role: "OWNER" }],
        mfa: { confirmadoEm },
      });
      await expect(
        service.login({ email: "bia@example.com", password: "correct-password", dispositivoConfiavel }),
      ).resolves.toHaveProperty("mfaObrigatorio", true);
    });
  });

  describe("renovação com requisições paralelas", () => {
    it("a requisição que chega com o token já trocado recebe o mesmo par, sem cair no login", async () => {
      const token = await jwt.signAsync({ sub: "user-1", organizationId: "org-1", role: "OWNER", jti: "paralela" }, { expiresIn: "7d" });
      prisma.refreshToken.findUnique.mockResolvedValueOnce({ id: "rt-1", revokedAt: null, expiresAt: new Date(Date.now() + 60_000) });
      prisma.refreshToken.update.mockResolvedValue({});
      prisma.membership.findUnique.mockResolvedValue({ role: "OWNER", user: { deletedAt: null } });

      const primeira = await service.refresh(token);
      // A segunda chega depois da troca: no banco o token já está revogado.
      prisma.refreshToken.findUnique.mockResolvedValueOnce({ id: "rt-1", revokedAt: new Date(), expiresAt: new Date(Date.now() + 60_000) });
      const segunda = await service.refresh(token);

      expect(segunda).toEqual(primeira);
    });
  });
});
