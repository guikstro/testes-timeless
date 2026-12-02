import { ApiError, Content, FunctionDeclaration, GoogleGenAI, Part } from "@google/genai";

/**
 * O que o resto do sistema sabe sobre o modelo de IA: um pedido entra, um
 * texto ou chamadas de função saem. Trocar o Gemini por outro provedor é
 * escrever outra classe com esta forma, sem mexer em nenhum recurso.
 */
export interface PedidoAoModelo {
  sistema: string;
  conteudos: Content[];
  ferramentas?: FunctionDeclaration[];
  /** Esquema JSON da resposta, quando o recurso quer dados e não prosa. */
  esquema?: unknown;
  maxTokens?: number;
  temperatura?: number;
}

export interface RespostaDoModelo {
  texto: string;
  chamadas: { nome: string; argumentos: Record<string, unknown> }[];
  /** As partes da resposta, para devolver no histórico do function calling. */
  partes: Part[];
  tokensEntrada: number;
  tokensSaida: number;
}

/** Erro do provedor, já separado entre "acabou a cota" e o resto. */
export class FalhaDoModelo extends Error {
  constructor(
    readonly tipo: "cota_por_minuto" | "cota_por_dia" | "outra",
    mensagem: string,
  ) {
    super(mensagem);
  }
}

export interface ModeloDeIa {
  readonly nome: string;
  gera(pedido: PedidoAoModelo): Promise<RespostaDoModelo>;
}

export const MODELO_DE_IA = Symbol("MODELO_DE_IA");

/**
 * Flash-Lite: o modelo com a maior cota grátis. O apelido "latest" acompanha
 * a versão estável mais nova sem trocar o nome aqui.
 */
export const MODELO_PADRAO = "gemini-flash-lite-latest";

export class ModeloGemini implements ModeloDeIa {
  private readonly cliente: GoogleGenAI;

  constructor(
    chave: string,
    readonly nome: string = MODELO_PADRAO,
  ) {
    this.cliente = new GoogleGenAI({ apiKey: chave });
  }

  async gera(pedido: PedidoAoModelo): Promise<RespostaDoModelo> {
    try {
      const resposta = await this.cliente.models.generateContent({
        model: this.nome,
        contents: pedido.conteudos,
        config: {
          systemInstruction: pedido.sistema,
          temperature: pedido.temperatura ?? 0.2,
          maxOutputTokens: pedido.maxTokens ?? 800,
          ...(pedido.ferramentas?.length ? { tools: [{ functionDeclarations: pedido.ferramentas }] } : {}),
          ...(pedido.esquema ? { responseMimeType: "application/json", responseJsonSchema: pedido.esquema } : {}),
          abortSignal: AbortSignal.timeout(25_000),
        },
      });
      const uso = resposta.usageMetadata;
      return {
        texto: (resposta.text ?? "").trim(),
        chamadas: (resposta.functionCalls ?? []).map((c) => ({ nome: c.name ?? "", argumentos: c.args ?? {} })),
        partes: resposta.candidates?.[0]?.content?.parts ?? [],
        tokensEntrada: uso?.promptTokenCount ?? 0,
        tokensSaida: (uso?.candidatesTokenCount ?? 0) + (uso?.thoughtsTokenCount ?? 0),
      };
    } catch (erro) {
      throw classificaFalha(erro);
    }
  }
}

/**
 * O 429 do Google vem com o nome da cota estourada. A diária leva "PerDay"
 * no nome; a por minuto passa sozinha em alguns segundos.
 */
export function classificaFalha(erro: unknown): FalhaDoModelo {
  const mensagem = erro instanceof Error ? erro.message : String(erro);
  const status = erro instanceof ApiError ? erro.status : /\b429\b/.test(mensagem) ? 429 : 0;
  if (status === 429) {
    return new FalhaDoModelo(/PerDay/i.test(mensagem) ? "cota_por_dia" : "cota_por_minuto", mensagem.slice(0, 300));
  }
  return new FalhaDoModelo("outra", mensagem.slice(0, 300));
}
