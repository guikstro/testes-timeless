import { cookies } from "next/headers";
import { COOKIE_DO_PERIODO } from "./periodo-escolhido-nome";
import { hojeEmBrasilia } from "./medicao-de-leads";
import { periodoDaChave, resolvePeriodo, type PeriodoGlobal } from "./periodo-global-calculo";

export type { PeriodoGlobal, ChaveDoPeriodo } from "./periodo-global-calculo";

/** O período global em uso nesta tela (endereço, depois cookie, depois 30 dias). */
export async function periodoGlobal(params: { periodo?: string; de?: string; ate?: string; days?: string }): Promise<PeriodoGlobal> {
  const cookie = (await cookies()).get(COOKIE_DO_PERIODO)?.value;
  return resolvePeriodo(params, cookie, hojeEmBrasilia());
}

/**
 * Para telas que só sabem contar "os últimos N dias" (Instagram): um mês
 * fechado ou um intervalo personalizado vira os últimos 30 dias.
 */
export async function periodoContadoAteHoje(params: { periodo?: string; de?: string; ate?: string; days?: string }): Promise<PeriodoGlobal> {
  const periodo = await periodoGlobal(params);
  return ["hoje", "7", "30", "90"].includes(periodo.chave) ? periodo : periodoDaChave("30", hojeEmBrasilia());
}
