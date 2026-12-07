import { NotificationsService } from "../notifications/notifications.service";
import { HttpStatus, Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import type Redis from "ioredis";
import { criaConexaoRedis } from "../common/queue/redis-connection";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcrypt";
import * as crypto from "crypto";
import { PrismaService } from "../common/prisma/prisma.service";
import { AppException } from "../common/exceptions/app-exception";
import { MembershipRole } from "@prisma/client";
import { MfaService } from "./mfa/mfa.service";
import { CARENCIA_EM_MS, decideRenovacao } from "./sessoes/decide-renovacao";
import { ContextoDoCliente } from "./sessoes/contexto-do-cliente";
import { slugLivre } from "../common/utils/slug-livre";
import { hashToken } from "../common/utils/hash-token";
import { isUniqueConstraintError } from "../common/utils/is-unique-constraint-error";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { ForgotPasswordDto } from "./dto/forgot-password.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";
import { ChangePasswordDto } from "./dto/change-password.dto";
import { ChangeEmailDto } from "./dto/change-email.dto";
import { enderecoDaAplicacao } from "../common/configuracao/ambiente";
import { EmailService } from "../common/email/email.service";
import {
  confirmacaoDeEmail,
  emailAlterado,
  novaContaCadastrada,
  recuperacaoDeSenha,
  senhaAlterada,
} from "../common/email/mensagens";
import { AuditoriaService } from "../auditoria/auditoria.service";
import { AuthenticatedUser, JwtPayload } from "./jwt-payload.interface";
import { TELAS_DO_CLIENTE, capacidadesDe } from "../common/permissoes/capacidades";
import { VERSAO_DOS_TERMOS } from "./versao-dos-termos";

const ACCESS_TOKEN_TTL = "1h";
const REFRESH_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 dias
const RESET_TOKEN_TTL_MS = 1000 * 60 * 60; // 1 hour
/**
 * Vinte e quatro horas, mais folgado que o de recuperação de senha.
 *
 * Recuperar senha é urgente e quem pediu está esperando; confirmar um e-mail
 * novo não é, e a pessoa pode só abrir aquela caixa no dia seguinte. Enquanto
 * o link não é aberto, nada muda, então a folga não abre risco nenhum.
 */
const EMAIL_CHANGE_TOKEN_TTL_MS = 1000 * 60 * 60 * 24;
const BCRYPT_ROUNDS = 12;
/** Uso interno: o cadastro público fecha depois desta quantidade de contas. */

// Compared against on every login with an unknown e-mail so the bcrypt cost
// is paid regardless — otherwise response time leaks whether an account
// exists (real accounts take ~bcrypt-compare-time longer to reject).
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("not-a-real-password", BCRYPT_ROUNDS);

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

/**
 * O que o login devolve quando a conta tem segundo fator.
 *
 * Nenhum token de sessão sai daqui: só uma permissão curta para apresentar o
 * código. Emitir a sessão antes do segundo fator e "completar" depois faria o
 * fator ser um aviso, não uma tranca.
 */
export interface DesafioDeSegundoFator {
  mfaObrigatorio: true;
  desafio: string;
}

export type ResultadoDeLogin = TokenPair | DesafioDeSegundoFator;

/**
 * Dois minutos para digitar seis dígitos já lidos do telefone.
 *
 * Curto de propósito: este token vale uma sessão inteira quando trocado, e
 * uma janela generosa aqui é uma janela para quem tiver a senha esperar
 * alguém desbloquear o telefone.
 */
const DESAFIO_MFA_TTL = "2m";

/**
 * Por quanto tempo o aparelho que acabou de passar pelo segundo fator fica
 * dispensado dele. Um dia: a pessoa digita o código uma vez e entra o resto do
 * dia só com a senha, no mesmo navegador.
 */
const APARELHO_CONFIAVEL_TTL = "24h";
const PROPOSITO_APARELHO = "mfa-confiavel";

/** O par emitido por uma renovação fica guardado o tempo da carência, para a requisição paralela que chegar com o mesmo token. */
const chaveDoSucessor = (hash: string) => `renovacao-sucessor:${hash}`;

@Injectable()
export class AuthService implements OnModuleDestroy {
  private readonly logger = new Logger(AuthService.name);
  /** Criado só quando a primeira renovação precisar: login e cadastro não usam Redis. */
  private redisDaRenovacao: Redis | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly email: EmailService,
    private readonly mfa: MfaService,
    private readonly auditoria: AuditoriaService,
    private readonly notificacoes: NotificationsService,
  ) {}

  async onModuleDestroy(): Promise<void> {
    await this.redisDaRenovacao?.quit().catch(() => undefined);
  }

  private redis(): Redis {
    return (this.redisDaRenovacao ??= criaConexaoRedis("AuthService.renovacao"));
  }

  /**
   * O segredo do token de aparelho confiável é derivado do segredo da sessão,
   * mas diferente dele: assim esse token nunca passa por token de acesso, e
   * um token de acesso nunca passa por ele.
   */
  private segredoDoAparelho(): string {
    const segredo = process.env.JWT_SECRET;
    if (!segredo) throw new Error("JWT_SECRET não configurado");
    return `${segredo}:${PROPOSITO_APARELHO}`;
  }

  /** Vale para este usuário e para o segundo fator que ele tem hoje (refazer o fator invalida os aparelhos lembrados). */
  private async aparelhoConfiavelVale(token: string | undefined, userId: string, mfaDesde: Date): Promise<boolean> {
    if (!token) return false;
    try {
      const p = await this.jwt.verifyAsync<{ sub: string; proposito: string; mfaDesde: number }>(token, { secret: this.segredoDoAparelho() });
      return p.proposito === PROPOSITO_APARELHO && p.sub === userId && p.mfaDesde === mfaDesde.getTime();
    } catch {
      return false;
    }
  }

  async register(dto: RegisterDto, contexto?: ContextoDoCliente): Promise<TokenPair> {
    // Cadastro aberto: quem chega cria a própria conta e a própria organização,
    // e é dono dela. Nunca vira operador da plataforma, nem a primeira conta:
    // `platformRole` abre todos os clientes, e o segundo fator não segura isso,
    // porque quem liga é a própria pessoa. Operador só entra por convite de
    // outro administrador (Configurações → Equipe, acesso "Equipe Timeless").
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) {
      throw new AppException("EMAIL_ALREADY_IN_USE", "Este e-mail já está em uso.", HttpStatus.CONFLICT);
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    // The findUnique-then-create checks above and below are not atomic, so
    // two identical requests can race past both checks; the unique
    // constraints are the real source of truth and P2002 here is expected,
    // not exceptional — without this catch it surfaced as a raw 500.
    let result: { user: { id: string }; membership: { organizationId: string; role: JwtPayload["role"] } };
    try {
      result = await this.prisma.$transaction(async (tx) => {
        const organization = await tx.organization.create({
          data: { name: dto.organizationName, slug: await slugLivre(tx, dto.organizationName) },
        });

        const user = await tx.user.create({
          data: {
            name: dto.name,
            email: dto.email,
            passwordHash,
            platformRole: null,
            ...(dto.aceitaOsTermos ? { termosAceitosEm: new Date(), versaoDosTermos: VERSAO_DOS_TERMOS } : {}),
          },
        });

        const membership = await tx.membership.create({
          data: { organizationId: organization.id, userId: user.id, role: "OWNER" },
        });

        return { user, membership };
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new AppException("EMAIL_ALREADY_IN_USE", "Este e-mail já está em uso.", HttpStatus.CONFLICT);
      }
      throw error;
    }

    await this.avisaAEquipe({
      nome: dto.name,
      email: dto.email,
      organizacao: dto.organizationName,
      organizationId: result.membership.organizationId,
    });

    return this.issueTokenPair(result.user.id, result.membership.organizationId, result.membership.role, undefined, {
      contexto,
    });
  }

  /**
   * Toda conta nova avisa a equipe Timeless, no sino e por e-mail: é uma
   * organização a mais na plataforma, e quem administra precisa saber quem
   * entrou sem convite.
   *
   * A equipe é a organização cujo dono é administrador da plataforma: é para
   * ela que o convite de equipe leva as pessoas. O aviso vai para a
   * organização (todos da equipe veem no sino) e o e-mail, para o dono.
   *
   * Nunca impede o cadastro: falhar ao avisar é um incômodo, falhar ao
   * cadastrar é perder quem chegou.
   */
  private async avisaAEquipe(nova: { nome: string; email: string; organizacao: string; organizationId: string }): Promise<void> {
    try {
      const donos = await this.prisma.membership.findMany({
        where: {
          role: "OWNER",
          organizationId: { not: nova.organizationId },
          organization: { deletedAt: null },
          user: { platformRole: "ADMIN", deletedAt: null },
        },
        select: { organizationId: true, user: { select: { email: true, name: true } } },
      });

      const endereco = `${enderecoDaAplicacao()}/clientes/${nova.organizationId}`;
      for (const organizationId of new Set(donos.map((dono) => dono.organizationId))) {
        await this.notificacoes.notificar({
          type: "conta.nova",
          organizationId,
          title: `Nova conta cadastrada: ${nova.organizacao}`,
          body: `${nova.nome} (${nova.email}) criou a conta e a organização ${nova.organizacao}, sem convite.`,
        });
      }
      for (const dono of donos) {
        await this.email.enfileirar(novaContaCadastrada(dono.user.email, dono.user.name, nova, endereco));
      }
    } catch (erro) {
      this.logger.error(JSON.stringify({ event: "aviso_de_conta_nova_falhou", error: String(erro) }));
    }
  }

  async login(dto: LoginDto, contexto?: ContextoDoCliente): Promise<ResultadoDeLogin> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      // Vínculo com organização apagada não conta. Sem este filtro, entrar
      // funcionava e a sessão morria logo depois em `getSession`, que confere
      // isto: o resultado era um login que dava certo e uma tela que dizia
      // "sessão inválida", sem nada explicando por quê.
      include: {
        memberships: { where: { organization: { deletedAt: null } } },
        mfa: { select: { confirmadoEm: true } },
      },
    });

    const passwordMatches = await bcrypt.compare(dto.password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
    // Conta desativada responde igual a e-mail que não existe, e depois de
    // pagar o mesmo custo de bcrypt: separar as duas respostas transformaria
    // o login num verificador de quem já teve conta aqui.
    if (!user || user.deletedAt || !passwordMatches) {
      // Senha errada de uma conta que existe fica registrada na organização
      // em que ela entraria: várias seguidas são o sinal de alguém tentando.
      // E-mail desconhecido não tem organização nenhuma a quem avisar.
      const alvo = user && !user.deletedAt ? escolheVinculo(user.memberships, dto.organizationId) : undefined;
      if (user && alvo) {
        this.auditoria.registraSemEsperar(
          { organizationId: alvo.organizationId, userId: user.id },
          { acao: "LOGIN_FAILED", entidade: "User", entidadeId: user.id, depois: { motivo: "senha incorreta" } },
        );
      }
      throw new AppException("INVALID_CREDENTIALS", "E-mail ou senha inválidos.", HttpStatus.UNAUTHORIZED);
    }

    if (user.memberships.length === 0) {
      throw new AppException(
        "NO_ORGANIZATION",
        "Este usuário não pertence a nenhuma organização.",
        HttpStatus.FORBIDDEN,
      );
    }

    const membership = escolheVinculo(user.memberships, dto.organizationId);

    if (!membership) {
      throw new AppException(
        "ORGANIZATION_NOT_FOUND",
        "Organização não encontrada para este usuário.",
        HttpStatus.FORBIDDEN,
      );
    }

    /*
      Com segundo fator ativo, o login para aqui.

      `confirmadoEm` nulo não conta: um segredo gerado e nunca provado é uma
      configuração pela metade, e exigi-lo trancaria quem fechou a aba no meio
      da inscrição.
    */
    if (user.mfa?.confirmadoEm && (await this.aparelhoConfiavelVale(dto.dispositivoConfiavel, user.id, user.mfa.confirmadoEm))) {
      const lembrado = await this.issueTokenPair(user.id, membership.organizationId, membership.role, undefined, { contexto });
      await this.auditoria.registra(
        { organizationId: membership.organizationId, userId: user.id },
        { acao: "LOGIN_SUCCEEDED", entidade: "User", entidadeId: user.id, depois: { segundoFator: "aparelho lembrado (24 h)" } },
      );
      return lembrado;
    }

    if (user.mfa?.confirmadoEm) {
      return {
        mfaObrigatorio: true,
        desafio: await this.jwt.signAsync(
          { sub: user.id, organizationId: membership.organizationId, role: membership.role, proposito: "mfa" },
          { expiresIn: DESAFIO_MFA_TTL },
        ),
      };
    }

    const par = await this.issueTokenPair(user.id, membership.organizationId, membership.role, undefined, { contexto });
    await this.auditoria.registra(
      { organizationId: membership.organizationId, userId: user.id },
      { acao: "LOGIN_SUCCEEDED", entidade: "User", entidadeId: user.id, depois: { segundoFator: false } },
    );
    return par;
  }

  /**
   * Troca o desafio pelo par de tokens, contra um código válido.
   *
   * O desafio carrega organização e papel decididos no login, e não os aceita
   * de fora: sem isso, quem tivesse um desafio poderia pedir sessão em
   * qualquer organização.
   */
  async completarLogin(
    desafio: string,
    codigo: string,
    contexto?: ContextoDoCliente,
  ): Promise<TokenPair & { dispositivoConfiavel?: string }> {
    let payload: { sub: string; organizationId: string; role: MembershipRole; proposito?: string };
    try {
      payload = await this.jwt.verifyAsync(desafio);
    } catch {
      throw new AppException(
        "DESAFIO_EXPIRADO",
        "O tempo para confirmar o código acabou. Entre de novo.",
        HttpStatus.UNAUTHORIZED,
      );
    }

    // Um token de sessão não serve como desafio, e vice-versa: sem esta
    // conferência, um access token roubado pularia o segundo fator.
    if (payload.proposito !== "mfa") {
      throw new AppException("DESAFIO_INVALIDO", "Requisição inválida.", HttpStatus.UNAUTHORIZED);
    }

    const autor = { organizationId: payload.organizationId, userId: payload.sub };

    if (!(await this.mfa.confereSegundoFator(payload.sub, codigo))) {
      // A senha já estava certa: código errado aqui é alguém que tem a senha
      // e não tem o celular, que é exatamente o caso que o fator existe para
      // barrar, e o que mais vale registrar.
      this.auditoria.registraSemEsperar(autor, {
        acao: "LOGIN_FAILED",
        entidade: "User",
        entidadeId: payload.sub,
        depois: { motivo: "código do segundo fator incorreto" },
      });
      throw new AppException(
        "MFA_CODIGO_INVALIDO",
        "Código inválido. Use o código atual do aplicativo ou um código de recuperação.",
        HttpStatus.UNAUTHORIZED,
      );
    }

    const par = await this.issueTokenPair(payload.sub, payload.organizationId, payload.role, undefined, { contexto });
    await this.auditoria.registra(autor, {
      acao: "LOGIN_SUCCEEDED",
      entidade: "User",
      entidadeId: payload.sub,
      depois: { segundoFator: true },
    });

    // Lembra este aparelho por um dia. Amarrado ao fator atual: se o segundo
    // fator for refeito ou desligado, os aparelhos lembrados deixam de valer.
    const fator = await this.prisma.userMfa.findUnique({ where: { userId: payload.sub }, select: { confirmadoEm: true } });
    if (!fator?.confirmadoEm) return par;
    const dispositivoConfiavel = await this.jwt.signAsync(
      { sub: payload.sub, proposito: PROPOSITO_APARELHO, mfaDesde: fator.confirmadoEm.getTime() },
      { secret: this.segredoDoAparelho(), expiresIn: APARELHO_CONFIAVEL_TTL },
    );
    return { ...par, dispositivoConfiavel };
  }

  /**
   * Desliga o segundo fator: senha e código, os dois.
   *
   * Só o código bastaria para quem estivesse com a sessão aberta, e só a senha
   * bastaria para quem a tivesse roubado. Exigir os dois é o que faz desligar
   * custar o mesmo que o fator protege.
   */
  async desativarMfa(userId: string, senha: string, codigo: string): Promise<void> {
    const usuario = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!usuario || !(await bcrypt.compare(senha, usuario.passwordHash))) {
      throw new AppException("INVALID_CREDENTIALS", "Senha incorreta.", HttpStatus.UNAUTHORIZED);
    }

    await this.mfa.desativar(userId, codigo);
    await this.auditoria.registraParaAPessoa(userId, { acao: "MFA_DISABLED", entidade: "User", entidadeId: userId });
  }

  /**
   * Renova a sessão, à prova de requisições paralelas.
   *
   * O site abre várias requisições ao mesmo tempo (página, layout, dados), e
   * todas chegam com o mesmo token quando o de acesso vence. Só a primeira
   * podia renovar; as outras levavam "sessão expirada" e mandavam a pessoa para
   * o login, várias vezes ao dia. Agora quem chega junto recebe o mesmo par
   * que a primeira gerou, guardado pelo tempo da carência.
   */
  async refresh(refreshToken: string, contexto?: ContextoDoCliente): Promise<TokenPair> {
    const chave = chaveDoSucessor(hashToken(refreshToken));
    const doCache = await this.sucessorGuardado(chave);
    if (doCache) return doCache;
    try {
      const par = await this.renova(refreshToken, contexto);
      await this.redis().set(chave, JSON.stringify(par), "PX", CARENCIA_EM_MS).catch(() => undefined);
      return par;
    } catch (erro) {
      // A primeira ainda podia estar terminando: espera um pouco pelo par dela.
      for (let tentativa = 0; tentativa < 10; tentativa++) {
        await new Promise((resolve) => setTimeout(resolve, 200));
        const dela = await this.sucessorGuardado(chave);
        if (dela) return dela;
      }
      throw erro;
    }
  }

  private async sucessorGuardado(chave: string): Promise<TokenPair | null> {
    try {
      const salvo = await this.redis().get(chave);
      return salvo ? (JSON.parse(salvo) as TokenPair) : null;
    } catch {
      return null;
    }
  }

  private async renova(refreshToken: string, contexto?: ContextoDoCliente): Promise<TokenPair> {
    const tokenHash = hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { sessao: { select: { id: true, encerradaEm: true } } },
    });

    const veredicto = decideRenovacao(stored);

    /*
      Token reapresentado depois de rotacionado: alguém tem uma cópia.

      Não dá para saber se do outro lado está quem roubou ou quem foi roubado,
      e por isso a sessão inteira cai. A pessoa legítima entra de novo; quem
      roubou perde o que tinha. Ver `decideRenovacao` para a carência que
      impede isso de disparar numa corrida inocente entre duas abas.
    */
    if (veredicto === "reuso" && stored?.sessaoId) {
      await this.prisma.$transaction([
        this.prisma.sessao.update({
          where: { id: stored.sessaoId },
          data: { encerradaEm: new Date(), motivoDoEncerramento: "renovação reaproveitada" },
        }),
        this.prisma.refreshToken.updateMany({
          where: { sessaoId: stored.sessaoId, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ]);
      this.logger.warn(
        JSON.stringify({ event: "sessao_encerrada_por_reuso", userId: stored.userId, sessaoId: stored.sessaoId }),
      );
    }

    if (veredicto !== "valido" || !stored) {
      throw new AppException("INVALID_REFRESH_TOKEN", "Sessão expirada. Faça login novamente.", HttpStatus.UNAUTHORIZED);
    }

    // Encerrada por outra via, pela tela de sessões ou por troca de senha:
    // a renovação que sobrou não pode ressuscitá-la.
    if (stored.sessao?.encerradaEm) {
      throw new AppException("INVALID_REFRESH_TOKEN", "Sessão encerrada. Faça login novamente.", HttpStatus.UNAUTHORIZED);
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(refreshToken);
    } catch {
      throw new AppException("INVALID_REFRESH_TOKEN", "Sessão expirada. Faça login novamente.", HttpStatus.UNAUTHORIZED);
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    // Preserva a impersonação, mas **nunca** estende o prazo dela: renovar
    // carrega adiante o mesmo `impersonationExpiresAt` original. É o que
    // impede uma visita a um cliente de virar acesso indefinido.
    const impersonation = payload.impersonating
      ? { expiresAt: payload.impersonationExpiresAt ?? 0 }
      : undefined;

    if (impersonation && impersonation.expiresAt <= Math.floor(Date.now() / 1000)) {
      throw new AppException(
        "IMPERSONATION_EXPIRED",
        "A sessão dentro do cliente expirou. Entre novamente pela administração.",
        HttpStatus.UNAUTHORIZED,
      );
    }

    if (impersonation) {
      /*
        Visita de suporte: o operador não tem vínculo com a organização do
        cliente, então não há papel a reler. O que precisa ser reconferido é
        se ele ainda é operador da plataforma: revogar o acesso de alguém não
        pode esperar a visita dele terminar.
      */
      const operador = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { platformRole: true, deletedAt: true },
      });

      if (!operador?.platformRole || operador.deletedAt) {
        throw new AppException("INVALID_REFRESH_TOKEN", "Sessão expirada. Faça login novamente.", HttpStatus.UNAUTHORIZED);
      }

      return this.issueTokenPair(
        payload.sub,
        payload.organizationId,
        payload.role,
        impersonation,
        stored.sessaoId ? { id: stored.sessaoId } : { contexto },
      );
    }

    /*
      O papel vem do banco, nunca do token antigo.

      Renovar remontava o token a partir do papel que estava no token
      anterior, e isso tinha uma consequência que anulava a tela de equipe:
      rebaixar alguém de dono para membro não surtia efeito nenhum enquanto a
      pessoa mantivesse a sessão viva. Ela renovava sozinha a cada quinze
      minutos, sempre com o papel antigo, por até sete dias. Remover já
      revogava as sessões; rebaixar não, e o rebaixamento é justamente a ação
      pensada para quando não se quer expulsar ninguém.

      O vínculo também é reconferido aqui, e não só o papel: uma sessão de
      quem não está mais na organização não deve produzir token novo.
    */
    const vinculo = await this.prisma.membership.findUnique({
      where: { organizationId_userId: { organizationId: payload.organizationId, userId: payload.sub } },
      select: { role: true, user: { select: { deletedAt: true } } },
    });

    if (!vinculo || vinculo.user.deletedAt) {
      throw new AppException("INVALID_REFRESH_TOKEN", "Sessão expirada. Faça login novamente.", HttpStatus.UNAUTHORIZED);
    }

    // Linha de antes das sessões existirem ganha sessão aqui, na primeira
    // renovação: quem já estava logado não é expulso pela mudança.
    return this.issueTokenPair(
      payload.sub,
      payload.organizationId,
      vinculo.role,
      undefined,
      stored.sessaoId ? { id: stored.sessaoId } : { contexto },
    );
  }

  async logout(refreshToken: string): Promise<void> {
    const tokenHash = hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      select: {
        sessaoId: true,
        sessao: { select: { userId: true, organizationId: true, impersonando: true, encerradaEm: true } },
      },
    });

    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    // Sair encerra a sessão, e não só a renovação: o token de acesso deste
    // aparelho precisa parar de valer agora, não daqui a quinze minutos.
    if (stored?.sessaoId) {
      await this.prisma.sessao.updateMany({
        where: { id: stored.sessaoId, encerradaEm: null },
        data: { encerradaEm: new Date(), motivoDoEncerramento: "saiu" },
      });
    }

    // Só a primeira saída de uma sessão aberta: um segundo clique, ou o
    // cookie velho de uma sessão que já caiu, não é uma saída nova.
    const sessao = stored?.sessao;
    if (sessao && !sessao.encerradaEm) {
      await this.auditoria.registra(
        { organizationId: sessao.organizationId, userId: sessao.userId, impersonating: sessao.impersonando },
        {
          acao: sessao.impersonando ? "IMPERSONATION_ENDED" : "LOGOUT",
          entidade: "Sessao",
          entidadeId: stored.sessaoId!,
        },
      );
    }
  }

  /**
   * Always returns success regardless of whether the e-mail exists, to avoid
   * leaking account existence. O token só sai por e-mail, nunca na resposta.
   */
  async forgotPassword(dto: ForgotPasswordDto): Promise<{ message: string }> {
    // `deletedAt` no filtro: uma conta desativada não recupera a si mesma de
    // volta para dentro do sistema.
    const user = await this.prisma.user.findFirst({ where: { email: dto.email, deletedAt: null } });
    if (!user) {
      return { message: "Se o e-mail existir, enviaremos instruções de recuperação." };
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
      },
    });

    const endereco = `${enderecoDaAplicacao()}/redefinir-senha?token=${rawToken}`;
    await this.email.enfileirar(recuperacaoDeSenha(user.email, user.name, endereco));

    /*
      O token nunca volta na resposta, em ambiente nenhum.

      Antes ele voltava quando `NODE_ENV !== "production"`, e a imagem de
      produção não definia essa variável: esta rota pública entregava um token
      válido para qualquer e-mail existente. O atalho sumiu junto com a
      condição. Em desenvolvimento o token continua acessível, mas no log do
      servidor, por meio do provedor de registro.
    */
    return { message: "Se o e-mail existir, enviaremos instruções de recuperação." };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<void> {
    const tokenHash = hashToken(dto.token);
    const stored = await this.prisma.passwordResetToken.findUnique({ where: { tokenHash } });

    if (!stored || stored.usedAt || stored.expiresAt < new Date()) {
      throw new AppException("INVALID_RESET_TOKEN", "Token de recuperação inválido ou expirado.", HttpStatus.BAD_REQUEST);
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);

    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: stored.userId }, data: { passwordHash } }),
      this.prisma.passwordResetToken.update({
        where: { id: stored.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.encerraSessoesDe(stored.userId, "senha redefinida"),
      // Um pedido de troca de e-mail pendente é exatamente o que alguém
      // deixaria para trás depois de invadir a conta: ele esperaria a
      // confirmação e levaria o login junto. Retomar a senha o cancela.
      this.prisma.emailChangeToken.deleteMany({ where: { userId: stored.userId, usedAt: null } }),
    ]);

    await this.auditoria.registraParaAPessoa(stored.userId, {
      acao: "PASSWORD_RESET",
      entidade: "User",
      entidadeId: stored.userId,
      depois: { pelo: "link de recuperação por e-mail" },
    });
  }


  /**
   * Troca a senha de quem está logado.
   *
   * A senha atual é exigida mesmo havendo sessão aberta: sem isso, uma aba
   * esquecida num computador compartilhado vira troca de senha, e quem
   * passou por ali fica dono da conta.
   *
   * Todas as outras sessões caem, que é o ponto de trocar a senha quando se
   * desconfia de alguém. Um par novo de tokens é devolvido para quem trocou
   * continuar onde está, em vez de ser expulso pela própria ação.
   */
  async changePassword(
    quem: AuthenticatedUser,
    dto: ChangePasswordDto,
    contexto?: ContextoDoCliente,
  ): Promise<TokenPair> {
    this.recusaSeForVisita(quem);
    const user = await this.prisma.user.findUnique({ where: { id: quem.userId } });
    if (!user || user.deletedAt) {
      throw new AppException("NOT_FOUND", "Usuário não encontrado.", HttpStatus.NOT_FOUND);
    }

    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw new AppException("INVALID_PASSWORD", "Senha atual incorreta.", HttpStatus.BAD_REQUEST);
    }

    if (await bcrypt.compare(dto.newPassword, user.passwordHash)) {
      throw new AppException("SAME_PASSWORD", "A nova senha precisa ser diferente da atual.", HttpStatus.BAD_REQUEST);
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);

    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: quem.userId }, data: { passwordHash } }),
      this.prisma.refreshToken.updateMany({
        where: { userId: quem.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      // Todas, inclusive a desta aba: ela ganha uma sessão nova logo abaixo, e
      // começar do zero é mais simples de provar que manter uma exceção.
      this.encerraSessoesDe(quem.userId, "senha trocada"),
      // Mesmo motivo do `resetPassword`: trocar a senha é a ação de quem
      // desconfia, e um pedido de troca de e-mail pendente é o rastro que um
      // invasor deixaria para levar o login depois.
      this.prisma.emailChangeToken.deleteMany({ where: { userId: quem.userId, usedAt: null } }),
    ]);

    // O aviso não é para quem trocou, que já sabe: é para quem NÃO trocou.
    // É assim que a pessoa descobre no mesmo dia que perdeu a conta, em vez
    // de na próxima vez que tentar entrar.
    await this.email.enfileirar(senhaAlterada(user.email, user.name));
    await this.auditoria.registraParaAPessoa(user.id, { acao: "PASSWORD_CHANGED", entidade: "User", entidadeId: user.id });

    return this.issueTokenPair(user.id, quem.organizationId, quem.role, undefined, { contexto });
  }

  /**
   * Pede a troca do e-mail de acesso.
   *
   * Pede, não troca. O endereço novo só vira o login quando o link mandado
   * para ele é aberto. Antes a troca valia na hora, e um erro de digitação
   * tinha consequência definitiva: o login passava a ser um endereço que não
   * existe, e a recuperação de senha ia para lá também. Confirmar no destino
   * é o que prova que ele é alcançável antes de tudo depender dele.
   *
   * A senha atual continua sendo exigida, porque a confirmação prova que o
   * endereço existe e não que quem pediu é o dono da conta.
   */
  async changeEmail(quem: AuthenticatedUser, dto: ChangeEmailDto): Promise<{ message: string }> {
    this.recusaSeForVisita(quem);
    const user = await this.prisma.user.findUnique({ where: { id: quem.userId } });
    if (!user || user.deletedAt) {
      throw new AppException("NOT_FOUND", "Usuário não encontrado.", HttpStatus.NOT_FOUND);
    }

    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw new AppException("INVALID_PASSWORD", "Senha atual incorreta.", HttpStatus.BAD_REQUEST);
    }

    const novoEmail = dto.newEmail.trim().toLowerCase();
    if (novoEmail === user.email) {
      throw new AppException("SAME_EMAIL", "Este já é o seu e-mail.", HttpStatus.BAD_REQUEST);
    }

    // Conferido aqui só para não mandar um e-mail de confirmação que nunca
    // poderia dar certo. A garantia de verdade continua sendo a restrição
    // única no banco, na hora de confirmar: entre pedir e confirmar, outra
    // pessoa pode ter tomado o endereço.
    const ocupado = await this.prisma.user.findUnique({ where: { email: novoEmail } });
    if (ocupado) {
      // Mensagem genérica: dizer "já existe conta com este e-mail"
      // transformaria esta rota num verificador de quem tem conta aqui.
      throw new AppException("EMAIL_UNAVAILABLE", "Não foi possível usar este e-mail.", HttpStatus.CONFLICT);
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    await this.prisma.$transaction([
      // Um pedido novo cancela o anterior. Sem isto, dois links ficariam
      // válidos ao mesmo tempo, e o mais antigo poderia ser confirmado depois
      // por quem quer que o tenha recebido.
      this.prisma.emailChangeToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
      this.prisma.emailChangeToken.create({
        data: {
          userId: user.id,
          newEmail: novoEmail,
          tokenHash: hashToken(rawToken),
          expiresAt: new Date(Date.now() + EMAIL_CHANGE_TOKEN_TTL_MS),
        },
      }),
    ]);

    const endereco = `${enderecoDaAplicacao()}/confirmar-email?token=${rawToken}`;
    await this.email.enfileirar(confirmacaoDeEmail(novoEmail, user.name, endereco));

    return { message: "Enviamos um link de confirmação para o endereço novo." };
  }

  /**
   * Confirma a troca, aplicando o endereço novo.
   *
   * Sem sessão de propósito: quem confirma pode estar no leitor de e-mail de
   * outro aparelho, onde não há sessão aberta. Quem prova a identidade aqui é
   * o token, e a senha atual já foi exigida no pedido.
   */
  async confirmEmail(token: string): Promise<void> {
    const stored = await this.prisma.emailChangeToken.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });

    if (!stored || stored.usedAt || stored.expiresAt < new Date() || stored.user.deletedAt) {
      throw new AppException(
        "INVALID_EMAIL_TOKEN",
        "Link de confirmação inválido ou expirado.",
        HttpStatus.BAD_REQUEST,
      );
    }

    const emailAntigo = stored.user.email;

    try {
      await this.prisma.$transaction([
        this.prisma.user.update({ where: { id: stored.userId }, data: { email: stored.newEmail } }),
        this.prisma.emailChangeToken.update({ where: { id: stored.id }, data: { usedAt: new Date() } }),
        // As outras sessões caem: se a troca foi feita por quem não devia, é
        // aqui que ele perde os acessos que já tinha abertos.
        this.prisma.refreshToken.updateMany({
          where: { userId: stored.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
        this.encerraSessoesDe(stored.userId, "e-mail trocado"),
      ]);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        // Alguém tomou o endereço entre o pedido e a confirmação.
        throw new AppException("EMAIL_UNAVAILABLE", "Não foi possível usar este e-mail.", HttpStatus.CONFLICT);
      }
      throw error;
    }

    /*
      O aviso vai para o endereço ANTIGO, e sai agora e não no pedido.

      Agora porque é este o instante em que a conta muda de dono do ponto de
      vista do acesso. E para o antigo porque mandar para o novo avisaria
      justamente quem fez a troca, que já sabe: o endereço antigo é o único
      canal que ainda alcança o dono legítimo depois de uma tomada de conta.
    */
    await this.email.enfileirar(emailAlterado(emailAntigo, stored.user.name, stored.newEmail));
    await this.auditoria.registraParaAPessoa(stored.userId, {
      acao: "EMAIL_CHANGED",
      entidade: "User",
      entidadeId: stored.userId,
      antes: { email: emailAntigo },
      depois: { email: stored.newEmail },
    });
  }


  /**
   * Nem senha nem e-mail mudam de dentro de uma visita de suporte.
   *
   * Numa impersonação o token continua sendo do operador da plataforma, então
   * a senha atual que ele conhece é a dele. Sem esta trava, entrar para dar
   * suporte permitiria trocar a credencial do cliente e assumir a conta.
   */
  private recusaSeForVisita(quem: AuthenticatedUser): void {
    if (quem.impersonating) {
      throw new AppException(
        "IMPERSONATION_FORBIDDEN",
        "Não é possível alterar credenciais durante um acesso de suporte.",
        HttpStatus.FORBIDDEN,
      );
    }
  }

  /** Contexto da sessão para o shell da aplicação — ver `AuthController.session`. */
  async getSession(user: AuthenticatedUser) {
    const [record, organization, meta] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: user.userId },
        select: { id: true, name: true, email: true, platformRole: true, avatarUrl: true, tema: true },
      }),
      this.prisma.organization.findFirst({
        where: { id: user.organizationId, deletedAt: null },
        select: { id: true, name: true, logoUrl: true, brandColor: true, estilo: true, foco: true },
      }),
      this.prisma.metaConnection.findUnique({ where: { organizationId: user.organizationId }, select: { status: true } }),
    ]);

    if (!record || !organization) {
      throw new AppException("UNAUTHORIZED", "Sessão inválida.", HttpStatus.UNAUTHORIZED);
    }

    return {
      user: record,
      organization,
      role: user.role,
      impersonating: user.impersonating,
      // O papel Cliente não trabalha por áreas, mas o site precisa saber o que
      // mostrar: só Início, Vendas confirmadas, Anúncios e Acompanhamento.
      areas: user.role === "CLIENTE" ? [...TELAS_DO_CLIENTE] : (user.areas ?? null),
      soAcompanha: user.role === "CLIENTE",
      // O site esconde o que a pessoa não pode fazer a partir desta lista, em
      // vez de repetir as regras de papel do lado dele.
      capacidades: [...capacidadesDe(user)].sort(),
      // A Meta só conta como em uso conectada e sincronizando. Sem isso as
      // telas de resultado não mostram cartão, saldo nem alerta da Meta, e a
      // aba Instagram (que depende dela) sai do menu.
      metaEmUso: meta?.status === "CONNECTED",
    };
  }

  /**
   * A impersonação é propagada por todo caminho que emite tokens, inclusive
   * o refresh: se ela se perdesse na renovação, um operador da plataforma
   * acabaria com uma sessão comum dentro do cliente — sem o aviso na tela e
   * sem rastro de que aquilo era uma impersonação.
   *
   * O prazo vem junto num objeto só (em vez de um booleano solto + uma data
   * opcional) porque impersonar **sem** prazo não é um estado válido: seria
   * exatamente o acesso permanente que o prazo existe para evitar.
   *
   * Público (não privado) porque o módulo de administração precisa emitir o
   * par de tokens da organização em que o operador está entrando.
   */
  /**
   * Emite o par de tokens, dentro de uma sessão.
   *
   * `sessao` diz qual: `{ id }` continua uma que já existe, que é o caso da
   * renovação; `{ contexto }` abre uma nova, com o navegador e o IP de quem
   * entrou. Sem nenhum dos dois abre uma nova sem contexto, que é o caso das
   * poucas chamadas que não têm a requisição em mãos.
   */
  async issueTokenPair(
    userId: string,
    organizationId: string,
    role: JwtPayload["role"],
    impersonation?: { expiresAt: number },
    sessao?: { id: string } | { contexto?: ContextoDoCliente },
  ): Promise<TokenPair> {
    let sessaoId: string;

    if (sessao && "id" in sessao) {
      sessaoId = sessao.id;
      await this.prisma.sessao.update({
        where: { id: sessaoId },
        data: { ultimaAtividadeEm: new Date() },
      });
    } else {
      const contexto = sessao && "contexto" in sessao ? sessao.contexto : undefined;
      const criada = await this.prisma.sessao.create({
        data: {
          userId,
          organizationId,
          impersonando: impersonation !== undefined,
          userAgent: contexto?.userAgent ?? null,
          ip: contexto?.ip ?? null,
        },
        select: { id: true },
      });
      sessaoId = criada.id;
    }

    const claims = {
      sub: userId,
      organizationId,
      role,
      sid: sessaoId,
      ...(impersonation
        ? { impersonating: true as const, impersonationExpiresAt: impersonation.expiresAt }
        : {}),
    };

    const accessToken = await this.jwt.signAsync(
      { ...claims, jti: crypto.randomUUID() },
      { expiresIn: ACCESS_TOKEN_TTL },
    );
    const refreshToken = await this.jwt.signAsync(
      { ...claims, jti: crypto.randomUUID() },
      { expiresIn: Math.floor(REFRESH_TOKEN_TTL_MS / 1000) },
    );

    await this.prisma.refreshToken.create({
      data: {
        userId,
        sessaoId,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    });

    return { accessToken, refreshToken };
  }

  /**
   * Encerra as sessões de um usuário, com o motivo.
   *
   * Devolve a operação em vez de executá-la, para entrar nas transações que já
   * existem. Os cinco lugares que revogam sessão faziam isso só com a
   * renovação, e todos prometiam no comentário que "as outras sessões caem".
   * Nenhum cumpria por inteiro: o token de acesso seguia valendo até quinze
   * minutos. Encerrar a sessão é o que o derruba na próxima requisição.
   */
  encerraSessoesDe(userId: string, motivo: string, exceto?: string) {
    return this.prisma.sessao.updateMany({
      where: { userId, encerradaEm: null, ...(exceto ? { id: { not: exceto } } : {}) },
      data: { encerradaEm: new Date(), motivoDoEncerramento: motivo },
    });
  }
}

/**
 * O vínculo em que o login entra: o pedido, quando veio, ou o primeiro. O
 * mesmo cálculo serve para saber onde registrar uma senha errada.
 */
function escolheVinculo<T extends { organizationId: string }>(vinculos: T[], pedido?: string): T | undefined {
  return pedido ? vinculos.find((v) => v.organizationId === pedido) : vinculos[0];
}
