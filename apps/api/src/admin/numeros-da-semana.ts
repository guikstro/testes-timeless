import type { Periodo } from "../metricas/periodo";

/**
 * Os números de cada cliente na visão multi-cliente da equipe (Fase 2): a
 * semana que termina hoje contra a semana anterior. Tudo sai da camada única
 * de métricas (`MetricasService.doPeriodo`); aqui só se escolhem os períodos e
 * se compara, para nenhuma conta nova nascer fora dela.
 */

/** Soma dias a um dia civil `AAAA-MM-DD`, sem passar por fuso. */
export function somaDias(dia: string, dias: number): string {
  const d = new Date(`${dia}T12:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Os últimos 7 dias contando hoje, e os 7 antes deles. */
export function semanas(hoje: string): { atual: Periodo; anterior: Periodo } {
  return {
    atual: { de: somaDias(hoje, -6), ate: hoje },
    anterior: { de: somaDias(hoje, -13), ate: somaDias(hoje, -7) },
  };
}

/**
 * Variação em porcentagem inteira. Null quando a semana anterior é zero: de
 * zero para qualquer coisa não é porcentagem, e mostrar "+100%" ou "∞" diria
 * algo que não aconteceu.
 */
export function variacaoPercentual(atual: number, anterior: number): number | null {
  if (anterior <= 0) return null;
  return Math.round(((atual - anterior) / anterior) * 100);
}

export interface NumerosDaSemana {
  /** Contatos novos nos últimos 7 dias, sem os que estão fora das métricas. */
  conversas: number;
  /** Variação das conversas contra os 7 dias anteriores. Null sem base de comparação. */
  variacaoConversas: number | null;
  /** Investido ÷ conversas de anúncio nos 7 dias. Null sem gasto ou sem conversa de anúncio. */
  custoPorConversaCentavos: number | null;
}

export function numerosDaSemana(
  atual: { conversas: number; custoPorConversaCentavos: number | null },
  anterior: { conversas: number },
): NumerosDaSemana {
  return {
    conversas: atual.conversas,
    variacaoConversas: variacaoPercentual(atual.conversas, anterior.conversas),
    custoPorConversaCentavos: atual.custoPorConversaCentavos,
  };
}
