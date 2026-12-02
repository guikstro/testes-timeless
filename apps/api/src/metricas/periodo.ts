import { fimDoDia, inicioDoDia } from "../common/tempo";

/**
 * O período de qualquer métrica do painel: dois dias civis brasileiros,
 * inclusivos nas duas pontas (`AAAA-MM-DD`). É o mesmo formato em todas as
 * telas, para que "30 dias" signifique a mesma coisa no Resumo e na Verba.
 */
export interface Periodo {
  de: string;
  ate: string;
}

/** Instantes que fecham o período, para filtrar datas com hora (contato, venda, clique). */
export function instantesDo(periodo: Periodo): { inicio: Date; fim: Date } {
  return { inicio: inicioDoDia(periodo.de), fim: fimDoDia(periodo.ate) };
}

/**
 * Datas do gasto, gravadas na meia-noite UTC do dia civil. A janela precisa
 * estar no mesmo formato, ou perde um dia na ponta.
 */
export function diasDoGasto(periodo: Periodo): { de: Date; ate: Date } {
  return { de: new Date(`${periodo.de}T00:00:00.000Z`), ate: new Date(`${periodo.ate}T00:00:00.000Z`) };
}

/** Se um instante caiu no período. */
export function noPeriodo(instante: Date | null | undefined, limites: { inicio: Date; fim: Date }): boolean {
  if (!instante) return false;
  const t = instante.getTime();
  return t >= limites.inicio.getTime() && t <= limites.fim.getTime();
}
