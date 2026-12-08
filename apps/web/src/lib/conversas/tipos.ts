import { formataTelefone } from "@/lib/telefone";
/** O que `GET /conversations` devolve. */

export type EstagioDoLead = "NEW" | "IN_PROGRESS" | "QUALIFIED" | "MEETING_SCHEDULED" | "WON";

export interface ItemDaCaixa {
  id: string;
  lead: {
    id: string;
    name: string | null;
    normalizedPhone: string;
    status: EstagioDoLead;
    disqualifiedAt: string | null;
    fotoUrl?: string | null;
  };
  /** De onde veio, curto: "Google · Trabalhista", "Meta", "Direto". */
  origem?: string | null;
  ia?: { resumo: string; temperatura: Temperatura | null; vendaProvavel: boolean } | null;
  lastMessage: { direction: "INBOUND" | "OUTBOUND"; text: string | null; timestamp: string } | null;
  unreadCount: number;
  awaitingReply: boolean;
  /** Há quantos segundos o lead espera resposta. Null quando ninguém espera. */
  esperandoHaSegundos: number | null;
  /** O dia marcado para retomar o contato, quando há. */
  proximaAcaoEm?: string | null;
}

export interface Caixa {
  conversations: ItemDaCaixa[];
  total: number;
  /** Verdadeiro quando a lista bateu no teto e há conversas antigas fora dela. */
  truncado: boolean;
}

export type Temperatura = "quente" | "morno" | "frio";

/** O que a IA leu da conversa (`LeituraDaConversa` na API). */
export interface LeituraDaIa {
  resumo: string;
  proximoPasso: string | null;
  alerta: string | null;
  temperatura: Temperatura | null;
  etapa: EstagioDoLead | null;
  vendaProvavel: boolean;
  valorCentavos: number | null;
  updatedAt: string;
}

export const TEMPERATURA_VISUAL: Record<Temperatura, { rotulo: string; ponto: string; texto: string; dica: string }> = {
  quente: {
    rotulo: "Quente",
    ponto: "bg-rose-500",
    texto: "text-rose-700 dark:text-rose-300",
    dica: "A IA vê interesse forte e chance alta de fechar.",
  },
  morno: {
    rotulo: "Morno",
    ponto: "bg-amber-500",
    texto: "text-warning",
    dica: "Tem interesse, mas ainda falta decidir.",
  },
  frio: {
    rotulo: "Frio",
    ponto: "bg-sky-500",
    texto: "text-sky-700 dark:text-sky-300",
    dica: "Pouco interesse ou parou de responder.",
  },
};

export type FiltroDaCaixa = "all" | "unread" | "awaiting" | "antigas";

/** Mesmo limite do backend: a partir daqui a espera vira atraso. */
export const ATRASO_SEGUNDOS = 30 * 60;

export const ESTAGIO_ROTULO: Record<EstagioDoLead, string> = {
  NEW: "Novo",
  IN_PROGRESS: "Em atendimento",
  QUALIFIED: "Qualificado",
  MEETING_SCHEDULED: "Agendamento",
  WON: "Venda",
};

export function nomeDoLead(lead: { name: string | null; normalizedPhone: string }): string {
  return lead.name?.trim() || formataTelefone(lead.normalizedPhone);
}

export const ESTAGIO_TOM: Record<EstagioDoLead, "neutral" | "info" | "warning" | "success"> = {
  NEW: "neutral",
  IN_PROGRESS: "neutral",
  QUALIFIED: "info",
  MEETING_SCHEDULED: "warning",
  WON: "success",
};

export interface MensagemDaFicha {
  id: string;
  direction: "INBOUND" | "OUTBOUND";
  type: "TEXT" | "OTHER";
  text: string | null;
  timestamp: string;
  outboundStatus: "PENDING" | "SENT" | "FAILED" | null;
  sendError: string | null;
  /** Presente quando o áudio foi guardado; toca por `/api/midia/:id`. */
  midiaNome?: string | null;
  midiaSegundos?: number | null;
  /** O que foi dito no áudio, escrito pela IA. */
  transcricao?: string | null;
}

/**
 * A ficha do lead como a caixa de entrada precisa dela.
 *
 * É um recorte do que `GET /leads/:id` devolve, e não a resposta inteira: o
 * painel lateral mostra o essencial, e a ficha completa continua a um clique
 * de distância.
 */
export interface FichaDoLead {
  id: string;
  name: string | null;
  normalizedPhone: string;
  status: EstagioDoLead;
  disqualifiedAt: string | null;
  disqualifiedReason: string | null;
  firstContactAt: string;
  fotoUrl?: string | null;
  leituraDaIa?: LeituraDaIa | null;
  responsavel: { id: string; name: string } | null;
  proximaAcao: string | null;
  proximaAcaoEm: string | null;
  messages: MensagemDaFicha[];
  events: { id: string; type: string; occurredAt: string }[];
  attribution: {
    method: "CTWA_REFERRAL" | "TRACKING_LINK" | "UNKNOWN";
    confidence: "HIGH" | "NONE";
    evidence: Record<string, unknown> | null;
    trackingClick: {
      utmSource: string | null;
      utmCampaign: string | null;
      trackingLink: { name: string } | null;
    } | null;
  } | null;
  adReferences: {
    campaign: { externalId: string; name: string | null } | null;
    ad: { externalId: string; name: string | null } | null;
  };
  metrics: {
    firstResponseSeconds: number | null;
    clickToContactSeconds: number | null;
    inboundCount: number;
    outboundCount: number;
    awaitingReply: boolean;
    lastMessageAt: string | null;
  };
  sale: { amountCents: number | null; classifierType: "AUTOMATIC" | "MANUAL" } | null;
}
