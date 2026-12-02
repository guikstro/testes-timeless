import { cache } from "react";
import { apiFetch } from "./api-client";
import type { PerfilDoNegocio } from "./perfil-do-negocio";
import { Vocabulario, vocabularioDe } from "./vocabulario";

/** O vocabulário do cliente atual, buscado uma vez por requisição. Sem perfil, o neutro. */
export const vocabularioAtual = cache(async (): Promise<Vocabulario> => {
  const perfil = await apiFetch<{ perfil: PerfilDoNegocio | null }>("/organizations/current/perfil")
    .then((r) => r.perfil)
    .catch(() => null);
  return vocabularioDe(perfil);
});
