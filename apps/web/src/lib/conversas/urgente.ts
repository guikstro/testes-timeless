import type { ItemDaCaixa } from "./tipos";

/**
 * A conversa que abre sozinha em Conversas: quem espera resposta há mais
 * tempo; se ninguém espera, a mais recente. Null com a caixa vazia.
 */
export function conversaMaisUrgente(conversas: ItemDaCaixa[]): string | null {
  const esperando = conversas
    .filter((c) => c.esperandoHaSegundos !== null)
    .sort((a, b) => (b.esperandoHaSegundos ?? 0) - (a.esperandoHaSegundos ?? 0));
  if (esperando.length > 0) return esperando[0].lead.id;
  const recentes = [...conversas].sort(
    (a, b) => Date.parse(b.lastMessage?.timestamp ?? "0") - Date.parse(a.lastMessage?.timestamp ?? "0"),
  );
  return recentes[0]?.lead.id ?? null;
}
