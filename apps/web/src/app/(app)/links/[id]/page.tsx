import Link from "next/link";
import { notFound } from "next/navigation";
import { apiFetch, ApiRequestError } from "@/lib/api-client";
import { BotaoCopiar } from "@/components/ui/copy-button";
import { LembraPeriodo } from "@/components/lembra-periodo";
import { diasEscolhidos } from "@/lib/periodo-escolhido";
import { dataCompleta, tempoRelativo } from "@/lib/relative-time";
import { AtualizaAoVivo } from "@/components/notifications/atualiza-ao-vivo";
import { BarrasDoFunil, Funil, NotaDoQueFicouDeFora, PERIODOS_DOS_LINKS, SeletorDePeriodo } from "../analise";

export const metadata = { title: "Link" };

interface Analise {
  link: { id: string; name: string; code: string; destinationUrl: string; publicUrl: string; createdAt: string };
  dias: number;
  funil: Funil;
  robos: number;
  repetidos: number;
  porDia: { dia: string; reais: number; robos: number; repetidos: number }[];
  porHora: number[];
  aparelhos: { nome: string; total: number }[];
  aplicativos: { nome: string; total: number }[];
  recentes: {
    id: string;
    quando: string;
    tipo: "real" | "robo" | "repetido";
    aparelho: string;
    aplicativo: string;
    lead: { id: string; nome: string | null } | null;
  }[];
}


/**
 * Tudo sobre um link: o funil dele, quando as pessoas clicam, de que aparelho
 * e aplicativo, e os últimos cliques um a um, com os robôs marcados.
 */
export default async function PaginaDoLink({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ days?: string }>;
}) {
  const [{ id }, busca] = await Promise.all([params, searchParams]);
  const dias = await diasEscolhidos(busca.days, PERIODOS_DOS_LINKS);
  const analise = await apiFetch<Analise>(`/tracking-links/${encodeURIComponent(id)}/analise?days=${dias}`).catch((erro) => {
    if (erro instanceof ApiRequestError && (erro.status === 404 || erro.status === 400)) notFound();
    throw erro;
  });
  const { link, funil } = analise;

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <AtualizaAoVivo />
      <LembraPeriodo dias={dias} />

      <header className="space-y-3">
        <Link href="/links" className="focus-ring rounded text-apoio text-ink-mute hover:text-ink">
          ← Todos os links
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">{link.name}</h1>
            <p className="mt-1 text-apoio text-ink-mute">
              <span title={dataCompleta(link.createdAt)}>Criado {tempoRelativo(link.createdAt)}</span>
            </p>
          </div>
          <SeletorDePeriodo dias={dias} href={(p) => `/links/${link.id}?days=${p}`} />
        </div>
        <div className="flex min-w-0 items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2">
          <code className="min-w-0 flex-1 truncate font-mono text-apoio text-ink-soft">{link.publicUrl}</code>
          <BotaoCopiar texto={link.publicUrl} rotulo={`Copiar o link de ${link.name}`} comTexto />
        </div>
      </header>

      <section className="space-y-4 rounded-2xl border border-line bg-panel p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Do clique ao contrato, nos últimos {dias} dias</h2>
        <BarrasDoFunil funil={funil} />
        <NotaDoQueFicouDeFora robos={analise.robos} repetidos={analise.repetidos} />
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Cliques por dia</h2>
        <CliquesPorDia porDia={analise.porDia} />
      </section>

      <div className="grid gap-6 md:grid-cols-3">
        <section className="space-y-3 md:col-span-1">
          <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Que horas clicam</h2>
          <PorHora porHora={analise.porHora} />
        </section>
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Aplicativo</h2>
          <Distribuicao itens={analise.aplicativos} />
        </section>
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Aparelho</h2>
          <Distribuicao itens={analise.aparelhos} />
        </section>
      </div>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Últimos cliques</h2>
          <span className="flex items-center gap-1.5 text-apoio text-ink-mute">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden /> Ao vivo
          </span>
        </div>
        <UltimosCliques recentes={analise.recentes} />
      </section>
    </div>
  );
}

/** Barras empilhadas por dia: gente em cor, robôs e repetidos em cinza por cima. */
function CliquesPorDia({ porDia }: { porDia: Analise["porDia"] }) {
  const maior = Math.max(1, ...porDia.map((d) => d.reais + d.robos + d.repetidos));
  const total = porDia.reduce((s, d) => s + d.reais, 0);
  if (total === 0 && porDia.every((d) => d.robos + d.repetidos === 0)) {
    return <p className="rounded-2xl border border-line bg-panel px-4 py-8 text-center text-corpo text-ink-mute">Nenhum clique neste período.</p>;
  }
  const rotulo = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
  return (
    <div className="rounded-2xl border border-line bg-panel p-4">
      <div className="flex h-40 items-end gap-[2px]" role="img" aria-label={`${total} cliques de gente no período`}>
        {porDia.map((d) => {
          const tudo = d.reais + d.robos + d.repetidos;
          return (
            <div
              key={d.dia}
              className="flex h-full min-w-0 flex-1 flex-col justify-end"
              title={`${rotulo(d.dia)}: ${d.reais} de gente${d.robos ? `, ${d.robos} robô` : ""}${d.repetidos ? `, ${d.repetidos} repetido` : ""}`}
            >
              {d.robos + d.repetidos > 0 ? (
                <div className="w-full rounded-t-sm bg-ink-mute/25" style={{ height: `${((d.robos + d.repetidos) / maior) * 100}%` }} />
              ) : null}
              {d.reais > 0 ? (
                <div
                  className={`w-full bg-accent ${d.robos + d.repetidos > 0 ? "" : "rounded-t-sm"}`}
                  style={{ height: `${(d.reais / maior) * 100}%` }}
                />
              ) : tudo === 0 ? (
                <div className="h-px w-full bg-line" />
              ) : null}
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-rotulo tabular-nums text-ink-mute">
        <span>{rotulo(porDia[0].dia)}</span>
        <span className="flex items-center gap-3">
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-accent" aria-hidden /> gente</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-ink-mute/25" aria-hidden /> robô ou repetido</span>
        </span>
        <span>{rotulo(porDia[porDia.length - 1].dia)}</span>
      </div>
    </div>
  );
}

function PorHora({ porHora }: { porHora: number[] }) {
  const maior = Math.max(1, ...porHora);
  const pico = porHora.indexOf(Math.max(...porHora));
  const total = porHora.reduce((s, n) => s + n, 0);
  return (
    <div className="rounded-2xl border border-line bg-panel p-4">
      <div className="flex h-24 items-end gap-[2px]" role="img" aria-label="Cliques por hora do dia">
        {porHora.map((n, h) => (
          <div key={h} className="flex h-full flex-1 flex-col justify-end" title={`${h}h: ${n}`}>
            <div className={`w-full rounded-t-sm ${n > 0 ? "bg-accent" : "bg-line"}`} style={{ height: n > 0 ? `${(n / maior) * 100}%` : "1px" }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-rotulo tabular-nums text-ink-mute">
        <span>0h</span>
        <span>12h</span>
        <span>23h</span>
      </div>
      <p className="mt-2 text-apoio text-ink-soft">{total > 0 ? `Mais cliques por volta das ${pico}h (horário de Fortaleza).` : "Sem cliques de gente ainda."}</p>
    </div>
  );
}

function Distribuicao({ itens }: { itens: { nome: string; total: number }[] }) {
  const total = itens.reduce((s, i) => s + i.total, 0);
  if (total === 0) return <p className="rounded-2xl border border-line bg-panel p-4 text-apoio text-ink-mute">Sem cliques de gente ainda.</p>;
  return (
    <ul className="space-y-2.5 rounded-2xl border border-line bg-panel p-4">
      {itens.slice(0, 6).map((item) => (
        <li key={item.nome}>
          <div className="flex justify-between text-apoio">
            <span className="text-ink-soft">{item.nome}</span>
            <span className="tabular-nums text-ink-mute">{Math.round((item.total / total) * 100)}%</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-panel-soft">
            <div className="h-full rounded-full bg-accent" style={{ width: `${(item.total / total) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

const TIPO = {
  real: { rotulo: "Gente", classe: "bg-accent/15 text-ink" },
  repetido: { rotulo: "Repetido", classe: "bg-panel-soft text-ink-mute" },
  robo: { rotulo: "Robô", classe: "bg-panel-soft text-ink-mute" },
} as const;

function UltimosCliques({ recentes }: { recentes: Analise["recentes"] }) {
  if (recentes.length === 0) return <p className="rounded-2xl border border-line bg-panel px-4 py-8 text-center text-corpo text-ink-mute">Nenhum clique neste período.</p>;
  return (
    <ul className="divide-y divide-line/70 overflow-hidden rounded-2xl border border-line bg-panel">
      {recentes.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-apoio">
          <span className="w-28 shrink-0 tabular-nums text-ink-mute" title={dataCompleta(c.quando)}>
            {tempoRelativo(c.quando)}
          </span>
          <span className={`rounded-full px-2 py-0.5 text-rotulo font-medium ${TIPO[c.tipo].classe}`}>{TIPO[c.tipo].rotulo}</span>
          <span className="min-w-0 flex-1 truncate text-ink-soft">
            {c.aplicativo === "Desconhecido" && c.aparelho === "Desconhecido"
              ? "Navegador não informado"
              : `${c.aplicativo}${c.tipo !== "robo" ? ` · ${c.aparelho}` : ""}`}
          </span>
          {c.lead ? (
            <Link href={`/leads/${c.lead.id}`} className="focus-ring rounded font-medium text-accent hover:underline">
              Virou conversa{c.lead.nome ? `: ${c.lead.nome}` : ""} →
            </Link>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
