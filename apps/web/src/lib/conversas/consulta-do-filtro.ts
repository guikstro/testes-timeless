import type { FiltroDaCaixa } from "./tipos";

/*
  Fora de `inbox-view.tsx` de propósito: aquele arquivo é de cliente, e a
  página (servidor) também usa esta função. Atravessando a fronteira o Next
  troca o export por uma referência de cliente e a chamada estoura.
*/
/** O que cada filtro pede à API. "Atrasadas" fica no período; "Mais antigas" é o de antes dele. */
export function consultaDoFiltro(filtro: FiltroDaCaixa, periodo: { de: string; ate: string }): Record<string, string> {
  if (filtro === "awaiting") return { status: "awaiting", de: periodo.de, ate: periodo.ate };
  if (filtro === "antigas") return { status: "awaiting", ate: diaAnterior(periodo.de) };
  if (filtro === "unread") return { status: "unread" };
  return {};
}

function diaAnterior(dia: string): string {
  const d = new Date(`${dia}T12:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
