/**
 * Regra de concordância que vai nas instruções da IA. O modelo pequeno às
 * vezes escreve "1 conversas"; a correção abaixo cobre as palavras do painel.
 */
export const REGRA_DE_PLURAL =
  "Concorde o número com a palavra: 1 conversa, 2 conversas; 1 contato, 2 contatos; 1 cliente, 2 clientes.";

const PALAVRAS = ["conversa", "contato", "cliente", "venda", "lead", "campanha", "link", "pedido", "dia", "anúncio"];

const UM_NO_PLURAL = new RegExp(`(?<![\\d.,])\\b(1|um|uma) (${PALAVRAS.join("|")})s\\b`, "giu");

/** "1 conversas" vira "1 conversa"; "11 conversas" e "1,5 dias" ficam como estão. */
export function corrigePlural(texto: string): string {
  return texto.replace(UM_NO_PLURAL, "$1 $2");
}
