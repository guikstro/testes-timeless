/**
 * A comparação curta que acompanha cada número: "−19% vs. período anterior".
 *
 * Um formato só para o painel inteiro. Sem base anterior (zero antes), não há
 * proporção: sair de zero para dez é começar, e "+∞%" não diz nada.
 */
export interface Variacao {
  texto: string;
  sentido: "sobe" | "desce" | "igual" | "novo";
}

export function variacao(atual: number, anterior: number, referencia = "período anterior"): Variacao | null {
  if (anterior <= 0) {
    if (atual <= 0) return null;
    return { texto: "Primeiro período com dados", sentido: "novo" };
  }
  const pct = Math.round(((atual - anterior) / anterior) * 100);
  if (pct === 0) return { texto: referencia === "ontem" ? "Igual a ontem" : `Igual ao ${referencia}`, sentido: "igual" };
  // Sinal de menos tipográfico (U+2212), não o hífen.
  const sinal = pct > 0 ? "+" : "−";
  return { texto: `${sinal}${Math.abs(pct)}% vs. ${referencia}`, sentido: pct > 0 ? "sobe" : "desce" };
}
