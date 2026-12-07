import { LeadStatus } from "@prisma/client";
import { corrigePlural, REGRA_DE_PLURAL } from "../ia/texto";

/**
 * As regras puras da leitura das conversas pela IA: o pedido, o que se aceita
 * da resposta e o que pode mudar no Kanban. Sem banco, para ser testado.
 */

export const TEMPERATURAS = ["quente", "morno", "frio"] as const;
export type Temperatura = (typeof TEMPERATURAS)[number];

/** Etapas que a IA pode propor. "Virou cliente" só com venda confirmada por alguém. */
export const ETAPAS_DA_IA = ["NEW", "IN_PROGRESS", "QUALIFIED", "MEETING_SCHEDULED", "WON"] as const;

const ORDEM: Record<LeadStatus, number> = { NEW: 0, IN_PROGRESS: 1, QUALIFIED: 2, MEETING_SCHEDULED: 3, WON: 4 };

/** Abaixo disto a IA descreve, mas não move nada sozinha. */
export const CERTEZA_PARA_MOVER = 0.75;

export interface MensagemParaLer {
  direcao: "INBOUND" | "OUTBOUND";
  texto: string | null;
  em: Date;
}

export interface ConversaParaLer {
  id: string;
  nome: string | null;
  etapa: LeadStatus;
  mensagens: MensagemParaLer[];
}

export interface LeituraDaIa {
  id: string;
  resumo: string;
  proximoPasso: string | null;
  alerta: string | null;
  temperatura: Temperatura | null;
  etapa: LeadStatus | null;
  certeza: number;
  vendaProvavel: boolean;
  valorCentavos: number | null;
}

export const ESQUEMA_DA_LEITURA_DAS_CONVERSAS = {
  type: "object",
  properties: {
    leituras: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          resumo: { type: "string", description: "Uma frase: o que a pessoa quer e em que pé está." },
          proximoPasso: { type: "string", description: "O que a equipe deve fazer agora, em até 12 palavras. Vazio se nada." },
          alerta: { type: "string", description: "Risco concreto (sem resposta há dias, reclamação, desistência). Vazio se nenhum." },
          temperatura: { type: "string", enum: [...TEMPERATURAS] },
          etapa: { type: "string", enum: [...ETAPAS_DA_IA] },
          certeza: { type: "number", description: "De 0 a 1, a certeza sobre a etapa." },
          vendaProvavel: { type: "boolean", description: "A conversa mostra pagamento, contrato fechado ou compra combinada." },
          valorEmReais: { type: "number", description: "Valor da venda dito na conversa, em reais. 0 se não foi dito." },
        },
        required: ["id", "resumo", "temperatura", "etapa", "certeza", "vendaProvavel"],
      },
    },
  },
  required: ["leituras"],
};

export function instrucaoDaLeitura(negocio: string | null): string {
  return (
    "Você lê conversas de WhatsApp entre um negócio e pessoas que chegaram por anúncios e links. " +
    (negocio ? `O negócio: ${negocio}. ` : "") +
    "Para cada conversa, devolva a leitura no formato pedido. Etapas: NEW (só chegou, ninguém respondeu), " +
    "IN_PROGRESS (a equipe respondeu, ainda sem interesse claro), QUALIFIED (tem interesse real e perfil para comprar), " +
    "MEETING_SCHEDULED (horário, consulta ou visita combinados), WON (pagou ou fechou). " +
    "Mensagens marcadas EQUIPE são do negócio; CONTATO, da pessoa. Uma promessa da equipe não prova venda. " +
    "Português do Brasil, frases curtas, sem emoji, sem exclamação. Não invente nada que não esteja na conversa. " +
    REGRA_DE_PLURAL
  );
}

const MAX_MENSAGENS = 30;
const MAX_CARACTERES = 2400;

/** O texto de uma conversa para o pedido: as mais recentes, sem estourar o tamanho. */
export function textoDaConversa(conversa: ConversaParaLer): string {
  const linhas: string[] = [];
  let tamanho = 0;
  for (const m of [...conversa.mensagens].slice(-MAX_MENSAGENS).reverse()) {
    const texto = (m.texto ?? "[mídia]").replace(/\s+/g, " ").trim().slice(0, 400);
    const linha = `${m.direcao === "OUTBOUND" ? "EQUIPE" : "CONTATO"} ${m.em.toISOString().slice(0, 16).replace("T", " ")}: ${texto}`;
    if (tamanho + linha.length > MAX_CARACTERES) break;
    linhas.unshift(linha);
    tamanho += linha.length;
  }
  return `### Conversa id=${conversa.id} nome=${conversa.nome ?? "sem nome"} etapa atual=${conversa.etapa}\n${linhas.join("\n")}`;
}

const limpa = (texto: unknown, max: number): string | null => {
  if (typeof texto !== "string") return null;
  const t = corrigePlural(texto.replace(/\s+/g, " ").trim().replace(/!+/g, "."));
  return t ? t.slice(0, max) : null;
};

/** Lê o JSON da IA e descarta o que não tem a forma pedida ou não é de uma conversa enviada. */
export function leiturasValidas(texto: string, ids: Set<string>): LeituraDaIa[] {
  let lido: { leituras?: unknown };
  try {
    lido = JSON.parse(texto) as { leituras?: unknown };
  } catch {
    return [];
  }
  if (!Array.isArray(lido.leituras)) return [];
  const vistos = new Set<string>();
  const saida: LeituraDaIa[] = [];
  for (const bruto of lido.leituras as Record<string, unknown>[]) {
    const id = typeof bruto?.id === "string" ? bruto.id : "";
    if (!ids.has(id) || vistos.has(id)) continue;
    const resumo = limpa(bruto.resumo, 240);
    if (!resumo) continue;
    vistos.add(id);
    const etapa = (ETAPAS_DA_IA as readonly string[]).includes(bruto.etapa as string) ? (bruto.etapa as LeadStatus) : null;
    const temperatura = (TEMPERATURAS as readonly string[]).includes(bruto.temperatura as string) ? (bruto.temperatura as Temperatura) : null;
    const certeza = typeof bruto.certeza === "number" && Number.isFinite(bruto.certeza) ? Math.min(1, Math.max(0, bruto.certeza)) : 0;
    const reais = typeof bruto.valorEmReais === "number" && Number.isFinite(bruto.valorEmReais) && bruto.valorEmReais > 0 ? bruto.valorEmReais : null;
    saida.push({
      id,
      resumo,
      proximoPasso: limpa(bruto.proximoPasso, 140),
      alerta: limpa(bruto.alerta, 160),
      temperatura,
      etapa,
      certeza,
      vendaProvavel: bruto.vendaProvavel === true,
      // Teto de R$ 10 milhões: acima disso é número lido errado, não venda.
      valorCentavos: reais && reais < 10_000_000 ? Math.round(reais * 100) : null,
    });
  }
  return saida;
}

/**
 * Para onde o card vai. Só para frente, nunca para "virou cliente" (isso pede
 * venda confirmada) e só com certeza suficiente. Null: fica onde está.
 */
export function proximaEtapa(atual: LeadStatus, leitura: Pick<LeituraDaIa, "etapa" | "certeza">): LeadStatus | null {
  if (!leitura.etapa || leitura.etapa === "WON" || leitura.certeza < CERTEZA_PARA_MOVER) return null;
  return ORDEM[leitura.etapa] > ORDEM[atual] ? leitura.etapa : null;
}
