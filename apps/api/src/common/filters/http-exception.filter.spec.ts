import { ArgumentsHost, HttpException, HttpStatus, Logger } from "@nestjs/common";
import { HttpExceptionFilter } from "./http-exception.filter";

function contexto(url = "/whatsapp-webhook/evolution/segredo") {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ method: "POST", url, idDaRequisicao: "req-1" }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

/** O erro que o body-parser levanta quando o corpo passa do limite. */
function corpoGrandeDemais() {
  return Object.assign(new Error("request entity too large"), {
    type: "entity.too.large",
    length: 14_680_064,
    limit: 10_485_760,
  });
}

describe("HttpExceptionFilter", () => {
  let erro: jest.SpyInstance;
  let aviso: jest.SpyInstance;

  beforeEach(() => {
    erro = jest.spyOn(Logger.prototype, "error").mockImplementation();
    aviso = jest.spyOn(Logger.prototype, "warn").mockImplementation();
  });

  afterEach(() => jest.restoreAllMocks());

  /*
    Durante semanas isto chegava como 500 com pilha de dez quadros, e o log
    dizia "erro não tratado" para o limite funcionando. A mensagem inteira do
    WhatsApp se perdia e a linha parecia qualquer outro defeito interno.
  */
  describe("corpo maior que o limite", () => {
    it("responde 413, e não 500", () => {
      const { host, status, json } = contexto();

      new HttpExceptionFilter().catch(corpoGrandeDemais(), host);

      expect(status).toHaveBeenCalledWith(HttpStatus.PAYLOAD_TOO_LARGE);
      expect(json).toHaveBeenCalledWith(expect.objectContaining({ code: "PAYLOAD_TOO_LARGE" }));
    });

    it("registra o tamanho e o limite, sem pilha", () => {
      const { host } = contexto();

      new HttpExceptionFilter().catch(corpoGrandeDemais(), host);

      // Aviso, não erro: quem lê precisa contar quantas foram recusadas, não
      // ler dez quadros de pilha do body-parser.
      expect(erro).not.toHaveBeenCalled();
      const registrado = JSON.parse(aviso.mock.calls[0][0] as string);
      expect(registrado).toMatchObject({
        event: "corpo_grande_demais",
        path: "/whatsapp-webhook/evolution/segredo",
        bytesRecebidos: 14_680_064,
        limite: 10_485_760,
      });
      expect(registrado).not.toHaveProperty("stack");
    });

    it("não confunde um 413 vindo do próprio produto com um corpo grande demais", () => {
      // Só o erro do body-parser tem `type: "entity.too.large"`. Reagir a
      // qualquer 413 roubaria a mensagem de quem a escreveu de propósito.
      const { host, json } = contexto();
      const nosso = new HttpException({ code: "ARQUIVO_GRANDE", message: "A logo passa de 2 MB." }, 413);

      new HttpExceptionFilter().catch(nosso, host);

      expect(json).toHaveBeenCalledWith(expect.objectContaining({ code: "ARQUIVO_GRANDE" }));
    });
  });

  it("continua registrando erro de verdade com a pilha", () => {
    const { host, status } = contexto("/api/leads");

    new HttpExceptionFilter().catch(new Error("estourou"), host);

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(JSON.parse(erro.mock.calls[0][0] as string)).toMatchObject({ event: "erro_nao_tratado" });
  });

  it("não registra erro do cliente", () => {
    const { host } = contexto("/api/leads");

    new HttpExceptionFilter().catch(new HttpException("faltou o telefone", 400), host);

    expect(erro).not.toHaveBeenCalled();
  });

  it("junta em texto a lista de mensagens do ValidationPipe", () => {
    // A tela de entrada espera texto. Com a lista crua, ela mostrava só
    // "Não foi possível entrar." no código do autenticador.
    const { host, json } = contexto("/api/auth/mfa/completar");
    const validacao = new HttpException(
      { code: "VALIDATION_ERROR", message: ["codigo curto", "codigo inválido"] },
      HttpStatus.BAD_REQUEST,
    );

    new HttpExceptionFilter().catch(validacao, host);

    expect(json).toHaveBeenCalledWith(expect.objectContaining({ message: "codigo curto, codigo inválido" }));
  });

  describe("rota que não existe", () => {
    it("troca a mensagem do Express por uma frase em português", () => {
      const { host, status, json } = contexto("/api/admin/organizations/1/foco");

      new HttpExceptionFilter().catch(new HttpException("Cannot PUT /api/admin/organizations/1/foco", HttpStatus.NOT_FOUND), host);

      expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
      expect(json).toHaveBeenCalledWith(expect.objectContaining({ code: "ROTA_INEXISTENTE" }));
      expect(JSON.stringify(json.mock.calls[0][0])).not.toContain("Cannot");
    });

    it("não mexe no 404 que a própria API escreveu", () => {
      const { host, json } = contexto("/api/leads/1");

      new HttpExceptionFilter().catch(new HttpException({ code: "NOT_FOUND", message: "Lead não encontrado." }, HttpStatus.NOT_FOUND), host);

      expect(json).toHaveBeenCalledWith(expect.objectContaining({ code: "NOT_FOUND", message: "Lead não encontrado." }));
    });
  });
});
