import { apiFetch } from "@/lib/api-client";
import {
  juntaComIa,
  type AcaoDaIa,
  type Recomendacao,
} from "@/lib/inicio/o-que-fazer";
import { OQueFazer } from "./blocos";

interface Leitura {
  itens: { texto: string; acao: AcaoDaIa }[];
}

/**
 * "O que fazer" com a leitura da IA. Fica dentro de um Suspense: a tela abre
 * com os avisos de regra e a IA completa quando responder. A leitura é
 * guardada pelo dia na API, então só a primeira visita do dia espera.
 */
export async function OQueFazerComIa({
  regras,
  de,
  ate,
  titulo,
  solto,
  vazio,
}: {
  regras: Recomendacao[];
  de: string;
  ate: string;
  titulo?: string;
  solto?: boolean;
  vazio?: string;
}) {
  if (regras.length >= 3)
    return (
      <OQueFazer itens={regras} titulo={titulo} solto={solto} vazio={vazio} />
    );
  const leitura = await apiFetch<Leitura>(
    `/ia/leitura-do-inicio?${new URLSearchParams({ de, ate })}`,
  ).catch(() => null);
  return (
    <OQueFazer
      itens={juntaComIa(regras, leitura?.itens ?? [])}
      titulo={titulo}
      solto={solto}
      vazio={vazio}
    />
  );
}
