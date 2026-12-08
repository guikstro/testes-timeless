import {
  configuracaoDoAmbiente,
  corpoDaMudancaDeStatus,
  mensagemDoGoogle,
  motivoDaRecusa,
  statusParaOGoogle,
  textoDaRecusa,
  VERSAO_PADRAO,
} from "./controle-do-google-ads";
import { ControleDoGoogleAdsService } from "./controle-do-google-ads.service";
import { GoogleAdsApiError } from "./google-ads-api.client";

const ENV_COMPLETO = {
  GOOGLE_ADS_CLIENT_ID: "id",
  GOOGLE_ADS_CLIENT_SECRET: "segredo",
  GOOGLE_ADS_REFRESH_TOKEN: "refresh",
  GOOGLE_ADS_LOGIN_CUSTOMER_ID: "519-998-3766",
} as NodeJS.ProcessEnv;

describe("regras do controle do Google Ads", () => {
  it("lê a configuração e limpa a conta administradora", () => {
    const config = configuracaoDoAmbiente(ENV_COMPLETO);
    expect(config).toMatchObject({ loginCustomerId: "5199983766", developerToken: null, versao: VERSAO_PADRAO });
  });

  it("fica desligado quando falta uma peça", () => {
    expect(configuracaoDoAmbiente({ ...ENV_COMPLETO, GOOGLE_ADS_REFRESH_TOKEN: "" })).toBeNull();
  });

  it("monta o mutate que muda só o status", () => {
    expect(corpoDaMudancaDeStatus("123-456-7890", "999", statusParaOGoogle("ACTIVE"))).toEqual({
      operations: [
        { update: { resourceName: "customers/1234567890/campaigns/999", status: "ENABLED" }, updateMask: "status" },
      ],
    });
  });

  it("traduz conta não vinculada, acesso expirado e developer token", () => {
    const negado = {
      error: {
        code: 403,
        status: "PERMISSION_DENIED",
        details: [{ errors: [{ errorCode: { authorizationError: "USER_PERMISSION_DENIED" }, message: "sem acesso" }] }],
      },
    };
    expect(motivoDaRecusa(403, negado)).toBe("CONTA_NAO_VINCULADA");
    expect(mensagemDoGoogle(negado)).toBe("sem acesso");
    expect(motivoDaRecusa(400, { error: "invalid_grant", error_description: "expirou" })).toBe("ACESSO_EXPIRADO");
    expect(motivoDaRecusa(400, { error: { message: "DEVELOPER_TOKEN_PROHIBITED" } })).toBe("DEVELOPER_TOKEN");
    expect(motivoDaRecusa(400, { error: { message: "outra coisa" } })).toBe("OUTRO");
    expect(textoDaRecusa("CONTA_NAO_VINCULADA", "1234567890", "")).toContain("123-456-7890");
  });
});

describe("ControleDoGoogleAdsService", () => {
  const usuario = { userId: "u1", organizationId: "org-1", role: "OWNER" } as never;

  function monta({
    status = "ACTIVE",
    configurado = true,
    falha,
  }: { status?: string; configurado?: boolean; falha?: Error } = {}) {
    const prisma = {
      campaign: {
        findFirst: jest.fn().mockResolvedValue({ id: "c1", name: "Pesquisa", status }),
        update: jest.fn(),
      },
      googleAdsConexao: { findUnique: jest.fn().mockResolvedValue({ customerId: "1234567890" }) },
      mudancaNoAnuncio: { create: jest.fn().mockResolvedValue({ id: "r1" }), update: jest.fn() },
    };
    const google = {
      configuracao: jest.fn().mockReturnValue(configurado ? {} : null),
      mudarStatusDaCampanha: falha ? jest.fn().mockRejectedValue(falha) : jest.fn().mockResolvedValue(undefined),
    };
    const auditoria = { registra: jest.fn() };
    const service = new ControleDoGoogleAdsService(prisma as never, google as never, auditoria as never);
    return { service, prisma, google, auditoria };
  }

  it("pausa, registra no histórico e na auditoria", async () => {
    const { service, prisma, google, auditoria } = monta();
    await expect(service.mudarStatus(usuario, "999", "PAUSED")).resolves.toEqual({ alterado: true, status: "PAUSED" });
    expect(prisma.campaign.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { externalId: "999", organizationId: "org-1", platform: "GOOGLE" } }),
    );
    expect(google.mudarStatusDaCampanha).toHaveBeenCalledWith("1234567890", "999", "PAUSED");
    expect(prisma.mudancaNoAnuncio.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { aplicadoEm: expect.any(Date) } }),
    );
    expect(auditoria.registra).toHaveBeenCalled();
  });

  it("não escreve quando a campanha já está no estado pedido", async () => {
    const { service, google, prisma } = monta({ status: "PAUSED" });
    await expect(service.mudarStatus(usuario, "999", "PAUSED")).resolves.toEqual({ alterado: false, status: "PAUSED" });
    expect(google.mudarStatusDaCampanha).not.toHaveBeenCalled();
    expect(prisma.mudancaNoAnuncio.create).not.toHaveBeenCalled();
  });

  it("recusa quando o servidor não tem o acesso configurado", async () => {
    const { service } = monta({ configurado: false });
    await expect(service.mudarStatus(usuario, "999", "PAUSED")).rejects.toMatchObject({
      response: { code: "GOOGLE_ADS_DESLIGADO" },
    });
  });

  it("guarda a recusa do Google e explica o vínculo que falta", async () => {
    const { service, prisma, auditoria } = monta({ falha: new GoogleAdsApiError("CONTA_NAO_VINCULADA", "sem acesso") });
    await expect(service.mudarStatus(usuario, "999", "PAUSED")).rejects.toMatchObject({
      response: { code: "GOOGLE_CONTA_NAO_VINCULADA" },
    });
    expect(prisma.mudancaNoAnuncio.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { erro: "CONTA_NAO_VINCULADA: sem acesso" } }),
    );
    expect(prisma.campaign.update).not.toHaveBeenCalled();
    expect(auditoria.registra).not.toHaveBeenCalled();
  });

  it("recusa quem não pode gerenciar anúncios", async () => {
    const { service } = monta();
    const leitor = { userId: "u2", organizationId: "org-1", role: "CLIENTE" } as never;
    await expect(service.mudarStatus(leitor, "999", "PAUSED")).rejects.toBeDefined();
  });
});
