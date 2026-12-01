import { LinkDeConexaoService, normalizaTelefone } from "./link-de-conexao.service";

/** Redis em memória com o pedaço que o serviço usa. O TTL não expira sozinho: basta para as regras testadas. */
function redisFalso() {
  const dados = new Map<string, string>();
  const redis = {
    get: async (chave: string) => dados.get(chave) ?? null,
    ttl: async (chave: string) => (dados.has(chave) ? 86400 : -2),
    del: async (...chaves: string[]) => chaves.forEach((chave) => dados.delete(chave)),
    quit: async () => undefined,
    multi: () => {
      const operacoes: Array<() => void> = [];
      const transacao = {
        del: (chave: string) => (operacoes.push(() => dados.delete(chave)), transacao),
        set: (chave: string, valor: string) => (operacoes.push(() => dados.set(chave, valor)), transacao),
        exec: async () => operacoes.forEach((operacao) => operacao()),
      };
      return transacao;
    },
  };
  return { redis, dados };
}

const mockRedisFalso = redisFalso();
jest.mock("../../common/queue/redis-connection", () => ({ criaConexaoRedis: () => mockRedisFalso.redis }));

const tokenDe = (url: string) => url.split("/conectar-whatsapp/")[1];

describe("LinkDeConexaoService", () => {
  const conexoes = {
    getCurrent: jest.fn(),
    getQrCode: jest.fn(),
    connectViaQrCode: jest.fn().mockResolvedValue({ status: "PENDING_QR", qrCodeBase64: "data:qr" }),
  };
  const prisma = { organization: { findFirst: jest.fn().mockResolvedValue({ name: "Acme" }) } };
  const auditoria = { registra: jest.fn() };
  const service = new LinkDeConexaoService(prisma as never, conexoes as never, auditoria as never);

  beforeEach(() => {
    mockRedisFalso.dados.clear();
    conexoes.getCurrent.mockResolvedValue(null);
    process.env.WEB_APP_URL = "https://site.exemplo.com";
  });

  it("guarda só o hash: o token não aparece em nenhuma chave nem valor", async () => {
    const token = tokenDe((await service.gera("org-1")).url);

    const tudo = [...mockRedisFalso.dados.keys(), ...mockRedisFalso.dados.values()].join(" ");
    expect(tudo).not.toContain(token);
  });

  it("o link leva ao QR da organização certa e registra quem iniciou", async () => {
    const token = tokenDe((await service.gera("org-1")).url);

    await expect(service.situacao(token)).resolves.toEqual({ organizacao: "Acme", status: "PENDING_QR", qrCodeBase64: "data:qr" });
    expect(conexoes.connectViaQrCode).toHaveBeenCalledWith("org-1");
    expect(auditoria.registra).toHaveBeenCalled();
  });

  it("recusa token inventado sem dizer por quê", async () => {
    await expect(service.situacao("qualquer-coisa")).rejects.toMatchObject({ response: { code: "LINK_INVALIDO" } });
  });

  it("gerar um link novo invalida o anterior", async () => {
    const antigo = tokenDe((await service.gera("org-1")).url);
    await service.gera("org-1");

    await expect(service.situacao(antigo)).rejects.toMatchObject({ response: { code: "LINK_INVALIDO" } });
  });

  it("depois que a conexão abre, o link não inicia QR nem numa queda: só confirma e depois vence", async () => {
    const token = tokenDe((await service.gera("org-1")).url);
    await service.marcaConectado("org-1");
    // A conexão caiu logo depois: sem o uso único, o link daria um QR novo.
    conexoes.getCurrent.mockResolvedValue({ status: "PENDING_QR", provider: "EVOLUTION" });
    conexoes.connectViaQrCode.mockClear();
    conexoes.getQrCode.mockClear();

    await expect(service.situacao(token)).resolves.toEqual({ organizacao: "Acme", status: "CONNECTED", qrCodeBase64: null });
    expect(conexoes.connectViaQrCode).not.toHaveBeenCalled();
    expect(conexoes.getQrCode).not.toHaveBeenCalled();
    await expect(service.expiracao("org-1")).resolves.toBeNull();
  });

  it("organização já conectada: não reinicia o QR e o link deixa de valer", async () => {
    const token = tokenDe((await service.gera("org-1")).url);
    conexoes.getCurrent.mockResolvedValue({ status: "CONNECTED", provider: "EVOLUTION" });
    conexoes.connectViaQrCode.mockClear();

    await expect(service.situacao(token)).resolves.toMatchObject({ status: "CONNECTED" });
    expect(conexoes.connectViaQrCode).not.toHaveBeenCalled();
    await expect(service.situacao(token)).rejects.toMatchObject({ response: { code: "LINK_INVALIDO" } });
  });

  it("um cliente não enxerga o link do outro", async () => {
    const doCliente1 = tokenDe((await service.gera("org-1")).url);
    await service.gera("org-2");

    await service.situacao(doCliente1);
    expect(conexoes.connectViaQrCode).toHaveBeenLastCalledWith("org-1");
  });
});

describe("normalizaTelefone", () => {
  it("põe o 55 quando vem só DDD + número e aceita máscara", () => {
    expect(normalizaTelefone("(85) 99999-1234")).toBe("5585999991234");
    expect(normalizaTelefone("+55 85 9999-1234")).toBe("558599991234");
  });
  it("recusa o que não parece número de WhatsApp", () => {
    expect(normalizaTelefone("1234")).toBeNull();
    expect(normalizaTelefone("")).toBeNull();
  });
});

describe("LinkDeConexaoService.codigoPeloLink", () => {
  const conexoes = {
    getCurrent: jest.fn(),
    getQrCode: jest.fn(),
    connectViaQrCode: jest.fn().mockResolvedValue({ status: "PENDING_QR", qrCodeBase64: "data:qr" }),
    codigoDeParear: jest.fn().mockResolvedValue("ABCD1234"),
  };
  const prisma = { organization: { findFirst: jest.fn().mockResolvedValue({ id: "org-1", name: "Acme" }) } };
  const auditoria = { registra: jest.fn() };
  const service = new LinkDeConexaoService(prisma as never, conexoes as never, auditoria as never);

  beforeEach(() => {
    mockRedisFalso.dados.clear();
    conexoes.getCurrent.mockResolvedValue(null);
    conexoes.connectViaQrCode.mockClear();
    conexoes.codigoDeParear.mockClear();
    process.env.WEB_APP_URL = "https://site.exemplo.com";
  });

  it("inicia a conexão e devolve o código para o número normalizado", async () => {
    const token = tokenDe((await service.gera("org-1")).url);

    await expect(service.codigoPeloLink(token, "(85) 99999-1234")).resolves.toEqual({ codigo: "ABCD1234" });
    expect(conexoes.connectViaQrCode).toHaveBeenCalledWith("org-1");
    expect(conexoes.codigoDeParear).toHaveBeenCalledWith("org-1", "5585999991234");
  });

  it("não reinicia a conexão que já está esperando leitura", async () => {
    const token = tokenDe((await service.gera("org-1")).url);
    conexoes.getCurrent.mockResolvedValue({ status: "PENDING_QR", provider: "EVOLUTION" });

    await service.codigoPeloLink(token, "85999991234");
    expect(conexoes.connectViaQrCode).not.toHaveBeenCalled();
  });

  it("recusa telefone inválido, link inventado e organização já conectada", async () => {
    const token = tokenDe((await service.gera("org-1")).url);
    await expect(service.codigoPeloLink(token, "123")).rejects.toMatchObject({ response: { code: "TELEFONE_INVALIDO" } });
    await expect(service.codigoPeloLink("inventado", "85999991234")).rejects.toMatchObject({ response: { code: "LINK_INVALIDO" } });

    conexoes.getCurrent.mockResolvedValue({ status: "CONNECTED", provider: "EVOLUTION" });
    await expect(service.codigoPeloLink(token, "85999991234")).rejects.toMatchObject({ response: { code: "JA_CONECTADO" } });
    expect(conexoes.codigoDeParear).not.toHaveBeenCalled();
  });
});
