import { apiFetch } from "@/lib/api-client";
import type { PeriodoGlobal } from "@/lib/periodo-global";
import { Overview } from "../tipos";
import { Bloco, LinkDoPainel, PainelArrastavel } from "./painel-arrastavel";

/**
 * Os blocos que cada pessoa monta no Início (o antigo "Meu painel").
 *
 * Lê o painel salvo, os números do período e os links. Com `editavel`, é o
 * modo "Personalizar": arrastar, remover, alargar, salvar sozinho. Sem ele,
 * os blocos aparecem como ficaram, e só para quem já personalizou: o layout
 * padrão do Início é o Resumo.
 */
export async function MeuPainel({ periodo, editavel }: { periodo: PeriodoGlobal; editavel: boolean }) {
  const noPeriodo = `days=${periodo.dias}&${periodo.consulta}`;
  const painel = await apiFetch<{ blocos: Bloco[]; padrao: boolean }>("/painel").catch(() => null);
  if (!painel || (!editavel && (painel.padrao || painel.blocos.length === 0))) return null;

  const [overview, links] = await Promise.all([
    apiFetch<Overview>(`/analytics/overview?${noPeriodo}`),
    // O funil do período, e não o total da vida do link: cliques reais (sem
    // robôs nem repetidos) e conversas, na mesma janela dos outros blocos.
    apiFetch<{ links: { id: string; nome: string; cliques: number; conversas: number }[] }>(`/tracking-links/funil?${noPeriodo}`)
      .then(({ links: doPeriodo }) =>
        doPeriodo.map<LinkDoPainel>((l) => ({ id: l.id, name: l.nome, code: "", _count: { clicks: l.cliques }, leads: l.conversas })),
      )
      .catch(() => [] as LinkDoPainel[]),
  ]);

  return <PainelArrastavel inicial={painel.blocos} overview={overview} links={links} editavel={editavel} />;
}
