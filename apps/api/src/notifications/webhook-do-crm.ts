import { createHmac } from "crypto";
import { isIP } from "net";

/**
 * O que o CRM do cliente recebe, num formato só, qualquer que seja o CRM.
 *
 * Fica num arquivo sem dependências para ser testado sozinho: a forma do
 * corpo e a assinatura são o contrato com quem integra, e não podem mudar sem
 * querer.
 */
export type EventoDoCrm = "contato.novo" | "contato.qualificado" | "contato.reuniao_marcada" | "contato.virou_cliente";

export const EVENTOS_DO_CRM: EventoDoCrm[] = ["contato.novo", "contato.qualificado", "contato.reuniao_marcada", "contato.virou_cliente"];

/** Do aviso interno para o evento do CRM. O que não está aqui não sai. */
export function eventoDoCrm(tipo: string, etapa?: string): EventoDoCrm | null {
  if (tipo === "lead.created") return "contato.novo";
  if (tipo === "lead.qualified") return "contato.qualificado";
  if (tipo === "lead.won") return "contato.virou_cliente";
  if (tipo === "lead.stage_changed" && etapa === "MEETING_SCHEDULED") return "contato.reuniao_marcada";
  return null;
}

export interface ContatoParaOCrm {
  id: string;
  nome: string | null;
  telefone: string;
  email: string | null;
  etapa: string;
  origem: string;
  fonte: string | null;
  campanha: string | null;
  anuncio: string | null;
  termo: string | null;
  primeiroContatoEm: string;
  ultimaMensagem: string | null;
  linkNoPainel: string | null;
}

export interface CorpoDoCrm {
  evento: EventoDoCrm | "teste";
  enviadoEm: string;
  contato: ContatoParaOCrm;
}

/** Cabeçalho `X-Timeless-Assinatura: sha256=<hex>` sobre o corpo cru. */
export function assinatura(segredo: string, corpo: string): string {
  return `sha256=${createHmac("sha256", segredo).update(corpo).digest("hex")}`;
}

const FAIXAS_PRIVADAS = [/^10\./, /^127\./, /^169\.254\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^0\./, /^::1$/, /^f[cd]/i, /^fe80/i];

/**
 * Endereço aceito para o webhook. Só https, e nunca um endereço interno: o
 * envio sai do servidor, e um endereço da rede interna faria do painel uma
 * porta para dentro dela.
 */
export function motivoParaRecusarUrl(url: string, producao = process.env.NODE_ENV === "production"): string | null {
  let endereco: URL;
  try {
    endereco = new URL(url);
  } catch {
    return "Endereço inválido.";
  }
  const host = endereco.hostname.replace(/^\[|\]$/g, "");
  const local = host === "localhost" || host.endsWith(".localhost");
  if (endereco.protocol !== "https:" && !(local && !producao)) return "Use um endereço https.";
  if (producao && local) return "Endereço interno não é aceito.";
  if (isIP(host) && FAIXAS_PRIVADAS.some((faixa) => faixa.test(host)) && producao) return "Endereço interno não é aceito.";
  if (endereco.username || endereco.password) return "Tire usuário e senha do endereço.";
  return null;
}
