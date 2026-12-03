import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { Request, Response } from "express";
import { RegistroDeErros } from "../../observabilidade/registro-de-erros.service";
import { normalizaCaminho } from "../../observabilidade/assinatura";

interface ErrorBody {
  code: string;
  message: string;
  details?: unknown;
  /**
   * Vai na resposta para a tela poder mostrá-lo.
   *
   * É o que transforma "deu erro" em algo procurável: a pessoa lê o código na
   * tela e ele aparece igual no log, com a rota, a organização e a pilha.
   */
  requestId?: string;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger("ExceptionFilter");

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: ErrorBody = {
      code: "INTERNAL_ERROR",
      message: "Ocorreu um erro inesperado.",
    };

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === "string") {
        body = { code: defaultCodeForStatus(status), message: res };
      } else if (typeof res === "object" && res !== null) {
        const obj = res as Record<string, unknown>;
        body = {
          code: (obj.code as string) ?? defaultCodeForStatus(status),
          // Lista primeiro: o ValidationPipe manda um array, e com o `??` na
          // frente ele passava inteiro e a tela, que espera texto, caía na
          // mensagem genérica.
          message: Array.isArray(obj.message)
            ? (obj.message as string[]).join(", ")
            : typeof obj.message === "string"
              ? obj.message
              : "Erro na requisição.",
          details: obj.errors ?? undefined,
        };
      }
    }

    /*
      Rota que não existe: o Express responde "Cannot PUT /api/...", em inglês
      e com o caminho, e isso chegava cru à tela. Acontece quando o site já
      foi publicado e a API ainda não, e a pessoa só precisa saber disso.
    */
    if (status === HttpStatus.NOT_FOUND && ROTA_INEXISTENTE.test(body.message)) {
      body = { code: "ROTA_INEXISTENTE", message: "Esta função não existe na versão da API que está no ar." };
    }

    /*
      Corpo maior que o limite do body parser.

      Sem este ramo virava 500 com pilha de dez quadros, e o log dizia "erro
      não tratado" para algo que é o contrário disso: o limite funcionando.
      O custo não era cosmético. Uma instância da Evolution mandando mídia
      embutida derrubou 5% das mensagens recebidas por semanas, e ninguém viu,
      porque a linha se parecia com qualquer outro defeito interno.

      Agora é 413, que é o que o cliente precisa ler, e uma linha só, com o
      tamanho e o limite, que é o que alguém precisa contar.
    */
    const grandeDemais = corpoGrandeDemais(exception);
    if (grandeDemais) {
      this.logger.warn(
        JSON.stringify({
          event: "corpo_grande_demais",
          requestId: request.idDaRequisicao,
          method: request.method,
          path: request.url,
          // `length` é o Content-Length declarado; vem indefinido em envio
          // por chunks, e aí só o limite é conhecido.
          bytesRecebidos: grandeDemais.length,
          limite: grandeDemais.limit,
        }),
      );

      response.status(HttpStatus.PAYLOAD_TOO_LARGE).json({
        code: "PAYLOAD_TOO_LARGE",
        message: "O corpo da requisição passou do tamanho máximo aceito.",
        requestId: request.idDaRequisicao,
      });
      return;
    }

    const requestId = request.idDaRequisicao;

    /*
      Registra tudo que não seja erro do cliente.

      O corte é em 500 de propósito: um 400 é a validação funcionando, e um
      404 é alguém pedindo o que não existe. Registrar os dois afogaria o que
      importa, e o log só serve se der para achar o defeito de verdade dentro
      dele.
    */
    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      const usuario = (request as Request & { user?: { userId?: string; organizationId?: string } }).user;

      this.logger.error(
        JSON.stringify({
          event: "erro_nao_tratado",
          requestId,
          method: request.method,
          path: request.url,
          status,
          // Quem e de qual cliente: sem isso, um erro que só acontece numa
          // organização é impossível de reproduzir.
          organizationId: usuario?.organizationId,
          userId: usuario?.userId,
          message: exception instanceof Error ? exception.message : String(exception),
          stack: exception instanceof Error ? exception.stack : undefined,
        }),
      );
      // E vira registro na tela de saúde, agrupado por rota e mensagem.
      RegistroDeErros.anota({
        origem: "api",
        tipo: exception instanceof Error ? exception.name : "erro_nao_tratado",
        mensagem: exception instanceof Error ? exception.message : String(exception),
        detalhe: exception instanceof Error ? exception.stack : undefined,
        lugar: `${request.method} ${normalizaCaminho(request.originalUrl ?? request.url)}`,
        contexto: { requestId, status, caminho: request.url, organizationId: usuario?.organizationId },
      });
    }

    response.status(status).json({ ...body, requestId });
  }
}

/** A mensagem padrão do Express para rota desconhecida. */
const ROTA_INEXISTENTE = /^Cannot (GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS) \//;

function defaultCodeForStatus(status: number): string {
  switch (status) {
    case HttpStatus.BAD_REQUEST:
      return "VALIDATION_ERROR";
    case HttpStatus.UNAUTHORIZED:
      return "UNAUTHORIZED";
    case HttpStatus.FORBIDDEN:
      return "FORBIDDEN";
    case HttpStatus.NOT_FOUND:
      return "NOT_FOUND";
    case HttpStatus.CONFLICT:
      return "CONFLICT";
    default:
      return "ERROR";
  }
}

/** Erro do body-parser quando o corpo passa do limite, e não qualquer 413. */
function corpoGrandeDemais(exception: unknown): { length?: number; limit?: number } | null {
  if (typeof exception !== "object" || exception === null) return null;
  const erro = exception as { type?: string; length?: number; limit?: number };
  return erro.type === "entity.too.large" ? { length: erro.length, limit: erro.limit } : null;
}
