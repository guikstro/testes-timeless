/**
 * O saldo de uma conta pré-paga a partir das recargas registradas.
 *
 * Conta só o gasto a partir da primeira recarga: o que saiu antes dela foi
 * pago com dinheiro que ninguém registrou aqui, e descontá-lo deixaria o
 * saldo negativo sem motivo.
 */
export interface SaldoPorRecargas {
  recarregadoCentavos: number;
  gastoDesdeCentavos: number;
  saldoCentavos: number;
  desde: string;
  ultimaRecarga: { valorCentavos: number; pagoEm: string };
}

export function saldoPorRecargas(
  recargas: { amountCents: number; paidOn: Date }[],
  /** O gasto da plataforma a partir de `primeiraRecarga(recargas)`. */
  gasto: number,
): SaldoPorRecargas | null {
  if (recargas.length === 0) return null;
  const ordenadas = [...recargas].sort((a, b) => a.paidOn.getTime() - b.paidOn.getTime());
  const primeira = ordenadas[0].paidOn;
  const ultima = ordenadas[ordenadas.length - 1];
  const recarregado = ordenadas.reduce((soma, r) => soma + r.amountCents, 0);
  return {
    recarregadoCentavos: recarregado,
    gastoDesdeCentavos: gasto,
    saldoCentavos: recarregado - gasto,
    desde: primeira.toISOString().slice(0, 10),
    ultimaRecarga: { valorCentavos: ultima.amountCents, pagoEm: ultima.paidOn.toISOString().slice(0, 10) },
  };
}

/** O dia da primeira recarga: é dele em diante que o gasto conta. */
export function primeiraRecarga(recargas: { paidOn: Date }[]): Date | null {
  return recargas.reduce<Date | null>((menor, r) => (!menor || r.paidOn < menor ? r.paidOn : menor), null);
}
