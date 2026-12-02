import { cookies } from "next/headers";
import { COOKIE_DO_PERIODO } from "./periodo-escolhido-nome";
import { hojeEmBrasilia } from "./medicao-de-leads";
import { resolvePeriodo, type PeriodoGlobal } from "./periodo-global-calculo";

export type { PeriodoGlobal, ChaveDoPeriodo } from "./periodo-global-calculo";

/** O período global em uso nesta tela (endereço, depois cookie, depois 30 dias). */
export async function periodoGlobal(params: { periodo?: string; de?: string; ate?: string; days?: string }): Promise<PeriodoGlobal> {
  const cookie = (await cookies()).get(COOKIE_DO_PERIODO)?.value;
  return resolvePeriodo(params, cookie, hojeEmBrasilia());
}
