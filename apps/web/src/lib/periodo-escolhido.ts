import { cookies } from "next/headers";
import { COOKIE_DO_PERIODO } from "./periodo-escolhido-nome";

export { COOKIE_DO_PERIODO };

/**
 * O período que a pessoa escolheu por último, guardado num cookie.
 *
 * Resumo, Meu painel e Relatório tinham cada um o seu seletor e cada um
 * voltava para 30 dias ao abrir: escolher 7 dias no Resumo e ir para o
 * Relatório mostrava outro número para a mesma pergunta. Agora a escolha
 * vale para as três até ser trocada. O endereço (?days=) continua mandando,
 * para que um link copiado abra sempre no mesmo período.
 */
export async function diasEscolhidos(pedido: unknown, validos: readonly number[], padrao = 30): Promise<number> {
  const daUrl = Number(pedido);
  if (validos.includes(daUrl)) return daUrl;
  const guardado = Number((await cookies()).get(COOKIE_DO_PERIODO)?.value);
  return validos.includes(guardado) ? guardado : padrao;
}
