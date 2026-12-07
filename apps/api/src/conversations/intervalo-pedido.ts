/**
 * Lê `Range: bytes=inicio-fim` (um trecho só, o que os navegadores pedem para
 * áudio). `null` quando não há pedido válido: aí vai o arquivo inteiro.
 */
export function intervaloPedido(range: string | undefined, total: number): { inicio: number; fim: number } | null {
  const casamento = /^bytes=(\d*)-(\d*)$/.exec(range?.trim() ?? "");
  if (!casamento || total <= 0) return null;
  const [, a, b] = casamento;
  if (!a && !b) return null;
  let inicio: number;
  let fim: number;
  if (!a) {
    // "bytes=-500": os últimos 500.
    inicio = Math.max(0, total - Number(b));
    fim = total - 1;
  } else {
    inicio = Number(a);
    fim = b ? Math.min(Number(b), total - 1) : total - 1;
  }
  if (inicio > fim || inicio >= total) return null;
  return { inicio, fim };
}
