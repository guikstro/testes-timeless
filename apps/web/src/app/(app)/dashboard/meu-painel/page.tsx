import { apiFetch } from "@/lib/api-client";
import { formataDia } from "@/lib/periodo";
import { periodoGlobal } from "@/lib/periodo-global";
import { SeletorDePeriodo } from "@/components/seletor-de-periodo";
import { Overview } from "../tipos";
import { Bloco, LinkDoPainel, PainelArrastavel } from "./painel-arrastavel";

export const metadata = { title: "Meu painel" };

/**
 * O painel que o próprio cliente monta: arrasta os blocos que quer ver,
 * reordena, alarga, tira, e compara dois links num teste A/B. Fica salvo
 * por pessoa; o Dashboard de sempre continua lá para quem não quer montar.
 */
export default async function MeuPainelPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string; de?: string; ate?: string; days?: string }>;
}) {
  const periodo = await periodoGlobal(await searchParams);
  const noPeriodo = `days=${periodo.dias}&${periodo.consulta}`;
  const [overview, painel, links] = await Promise.all([
    apiFetch<Overview>(`/analytics/overview?${noPeriodo}`),
    apiFetch<{ blocos: Bloco[]; padrao: boolean }>("/painel"),
    // O funil do período, e não o total da vida do link: cliques reais (sem
    // robôs nem repetidos) e conversas, na mesma janela dos outros blocos.
    apiFetch<{ links: { id: string; nome: string; cliques: number; conversas: number }[] }>(`/tracking-links/funil?${noPeriodo}`)
      .then(({ links: doPeriodo }) => ({
        items: doPeriodo.map<LinkDoPainel>((l) => ({ id: l.id, name: l.nome, code: "", _count: { clicks: l.cliques }, leads: l.conversas })),
      }))
      .catch(() => ({ items: [] as LinkDoPainel[] })),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-apoio font-medium text-ink-mute">
            {periodo.rotulo}, de {formataDia(periodo.de)} a {formataDia(periodo.ate)}
          </p>
          <h1 className="text-xl font-semibold text-ink">Meu painel</h1>
          <p className="text-apoio text-ink-mute">
            Monte a sua visão do negócio: arraste para o painel os indicadores que mais importam e organize na ordem que preferir.
          </p>
        </div>
        <SeletorDePeriodo periodo={periodo} />
      </header>
      <PainelArrastavel inicial={painel.blocos} overview={overview} links={links.items} />
    </div>
  );
}
