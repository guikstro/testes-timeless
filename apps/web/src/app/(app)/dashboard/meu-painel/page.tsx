import { diasEscolhidos } from "@/lib/periodo-escolhido";
import { LembraPeriodo } from "@/components/lembra-periodo";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { Overview } from "../tipos";
import { Bloco, LinkDoPainel, PainelArrastavel } from "./painel-arrastavel";

export const metadata = { title: "Meu painel" };

const PERIODOS = [7, 30, 90];

/**
 * O painel que o próprio cliente monta: arrasta os blocos que quer ver,
 * reordena, alarga, tira, e compara dois links num teste A/B. Fica salvo
 * por pessoa; o Dashboard de sempre continua lá para quem não quer montar.
 */
export default async function MeuPainelPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { days: d } = await searchParams;
  const days = await diasEscolhidos(d, PERIODOS);
  const [overview, painel, links] = await Promise.all([
    apiFetch<Overview>(`/analytics/overview?days=${days}`),
    apiFetch<{ blocos: Bloco[]; padrao: boolean }>("/painel"),
    // O funil do período, e não o total da vida do link: cliques reais (sem
    // robôs nem repetidos) e conversas, na mesma janela dos outros blocos.
    apiFetch<{ links: { id: string; nome: string; cliques: number; conversas: number }[] }>(`/tracking-links/funil?days=${days}`)
      .then(({ links: doPeriodo }) => ({
        items: doPeriodo.map<LinkDoPainel>((l) => ({ id: l.id, name: l.nome, code: "", _count: { clicks: l.cliques }, leads: l.conversas })),
      }))
      .catch(() => ({ items: [] as LinkDoPainel[] })),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <LembraPeriodo dias={days} />
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">Meu painel</h1>
          <p className="text-apoio text-ink-mute">
            Monte a sua visão do negócio: arraste para o painel os indicadores que mais importam e organize na ordem que preferir.
          </p>
        </div>
        <nav className="flex items-center gap-1 rounded-full border border-line bg-panel p-1 text-apoio">
          {PERIODOS.map((p) => (
            <Link
              key={p}
              href={`?days=${p}`}
              className={`rounded-full px-3 py-1 ${p === days ? "bg-accent text-white" : "text-ink-mute hover:text-ink"}`}
            >
              {p} dias
            </Link>
          ))}
        </nav>
      </header>
      <PainelArrastavel inicial={painel.blocos} overview={overview} links={links.items} />
    </div>
  );
}
