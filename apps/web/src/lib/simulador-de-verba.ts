/**
 * O simulador de verba: as taxas reais do período aplicadas a outra verba.
 * Conta simples e proporcional, de propósito: serve para conversar sobre
 * ordem de grandeza, não para prometer resultado.
 */

export interface BaseDoSimulador {
  gastoCentavos: number;
  conversas: number;
  vendas: number;
  receitaCentavos: number;
}

export interface Simulacao {
  conversas: number;
  vendas: number | null;
  receitaCentavos: number | null;
  custoPorConversaCentavos: number;
}

/** Sem gasto ou sem conversa no período, não há taxa para aplicar. */
export function temBase(base: BaseDoSimulador): boolean {
  return base.gastoCentavos > 0 && base.conversas > 0;
}

export function simulaVerba(base: BaseDoSimulador, verbaCentavos: number): Simulacao | null {
  if (!temBase(base) || !Number.isFinite(verbaCentavos) || verbaCentavos <= 0) return null;
  const custoPorConversaCentavos = Math.round(base.gastoCentavos / base.conversas);
  const conversas = Math.floor(verbaCentavos / custoPorConversaCentavos);
  if (base.vendas <= 0) {
    return { conversas, vendas: null, receitaCentavos: null, custoPorConversaCentavos };
  }
  const vendas = Math.floor((conversas * base.vendas) / base.conversas);
  const receitaCentavos = base.receitaCentavos > 0 ? Math.round((vendas * base.receitaCentavos) / base.vendas) : null;
  return { conversas, vendas, receitaCentavos, custoPorConversaCentavos };
}

/** "1.500" ou "1.500,50" em reais para centavos; o que não for número vira null. */
export function reaisParaCentavos(texto: string): number | null {
  const limpo = texto.replace(/[^\d,]/g, "").replace(",", ".");
  if (!limpo) return null;
  const valor = Number(limpo);
  return Number.isFinite(valor) ? Math.round(valor * 100) : null;
}
