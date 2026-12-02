/**
 * O Instagram comercial: o que pedir à Meta e como ler a resposta.
 *
 * O perfil do Instagram vem da Página do Facebook a que ele está ligado, com o
 * mesmo token da Página. Os nomes das métricas são os de depois de 2025, quando
 * a Meta trocou "impressions" e "plays" por "views". Pedir um nome aposentado
 * derruba a chamada inteira, por isso a lista mora aqui.
 */

/** Métricas de todo post (foto, carrossel, vídeo e Reels). */
export const METRICAS_DA_MIDIA = ["views", "reach", "saved", "shares", "total_interactions"] as const;

/** Só existem em Reels. */
export const METRICAS_DO_REELS = ["ig_reels_avg_watch_time"] as const;

/** Quantas publicações recentes ler a cada rodada. */
export const PUBLICACOES_POR_LEITURA = 30;

export interface PerfilDoInstagramNaMeta {
  id: string;
  username?: string;
  name?: string;
  profile_picture_url?: string;
  followers_count?: number;
  media_count?: number;
}

export interface MidiaDoInstagramNaMeta {
  id: string;
  caption?: string;
  media_type: string;
  media_product_type?: string;
  permalink?: string;
  thumbnail_url?: string;
  media_url?: string;
  timestamp: string;
  like_count?: number;
  comments_count?: number;
}

export interface InsightDaMidiaNaMeta {
  name: string;
  values?: { value: number }[];
  total_value?: { value: number };
}

export interface NumerosDaMidia {
  visualizacoes: number | null;
  alcance: number | null;
  salvamentos: number | null;
  compartilhamentos: number | null;
  interacoes: number | null;
  tempoMedioMs: number | null;
}

/** Um número por métrica, venha ele em `values` ou em `total_value`. */
export function numerosDosInsights(insights: InsightDaMidiaNaMeta[]): NumerosDaMidia {
  const valor = (nome: string): number | null => {
    const item = insights.find((i) => i.name === nome);
    if (!item) return null;
    const bruto = item.total_value?.value ?? item.values?.[0]?.value;
    return typeof bruto === "number" && Number.isFinite(bruto) ? Math.round(bruto) : null;
  };
  return {
    visualizacoes: valor("views"),
    alcance: valor("reach"),
    salvamentos: valor("saved"),
    compartilhamentos: valor("shares"),
    interacoes: valor("total_interactions"),
    tempoMedioMs: valor("ig_reels_avg_watch_time"),
  };
}

/** Reels, Feed ou Story, como a tela mostra. */
export function formatoDa(midia: Pick<MidiaDoInstagramNaMeta, "media_product_type" | "media_type">): string {
  if (midia.media_product_type === "REELS") return "REELS";
  if (midia.media_product_type === "STORY") return "STORY";
  return "FEED";
}

/** A capa: vídeo e Reels mandam `thumbnail_url`; foto manda só `media_url`. */
export function capaDa(midia: Pick<MidiaDoInstagramNaMeta, "thumbnail_url" | "media_url" | "media_type">): string | null {
  if (midia.thumbnail_url) return midia.thumbnail_url;
  if (midia.media_type !== "VIDEO" && midia.media_url) return midia.media_url;
  return null;
}
