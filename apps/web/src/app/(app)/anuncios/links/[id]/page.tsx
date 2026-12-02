import Link from "next/link";
import { notFound } from "next/navigation";
import { apiFetch, ApiRequestError } from "@/lib/api-client";
import { BotaoCopiar } from "@/components/ui/copy-button";
import { periodoGlobal } from "@/lib/periodo-global";
import { periodoNaFrase } from "@/lib/periodo-global-calculo";
import { SeletorDePeriodo } from "@/components/seletor-de-periodo";
import { vocabularioAtual } from "@/lib/vocabulario-atual";
import { dataCompleta, tempoRelativo } from "@/lib/relative-time";
import { AtualizaAoVivo } from "@/components/notifications/atualiza-ao-vivo";
import { BarrasDoFunil, Funil, NotaDoQueFicouDeFora } from "../analise";
import { contagem } from "@/lib/plural";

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
  /** Cidades dos cliques reais; ausente na API antiga. */
  locais?: { nome: string; total: number }[];
  semLocal?: number;
  recentes: {
    id: string;
    quando: string;
    tipo: "real" | "robo" | "repetido";
    aparelho: string;
    aplicativo: string;
    /** Ausentes na API anterior. */
    sistema?: string | null;
    origem?: string | null;
    meio?: string | null;
    campanha?: string | null;
    conteudo?: string | null;
    termo?: string | null;
    veioDeAnuncio?: string | null;
    site?: string | null;
    local?: string | null;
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
  searchParams: Promise<{ days?: string; todos?: string; periodo?: string; de?: string; ate?: string }>;
}) {
  const [{ id }, busca] = await Promise.all([params, searchParams]);
  const periodo = await periodoGlobal(busca);
  const analise = await apiFetch<Analise>(`/tracking-links/${encodeURIComponent(id)}/analise?days=${periodo.dias}&${periodo.consulta}`).catch((erro) => {
    if (erro instanceof ApiRequestError && (erro.status === 404 || erro.status === 400)) notFound();
    throw erro;
  });
  const { link, funil } = analise;
  const vocabulario = await vocabularioAtual();

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <AtualizaAoVivo />

      <header className="space-y-3">
        <Link href="/anuncios/links" className="focus-ring rounded text-apoio text-ink-mute hover:text-ink">
          ← Todos os links
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">{link.name}</h1>
            <p className="mt-1 text-apoio text-ink-mute">
              <span title={dataCompleta(link.createdAt)}>Criado {tempoRelativo(link.createdAt)}</span>
            </p>
          </div>
          <SeletorDePeriodo periodo={periodo} />
        </div>
        <div className="flex min-w-0 items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2">
          <code className="min-w-0 flex-1 truncate font-mono text-apoio text-ink-soft">{link.publicUrl}</code>
          <BotaoCopiar texto={link.publicUrl} rotulo={`Copiar o link de ${link.name}`} comTexto />
        </div>
      </header>

      <section className="space-y-4 rounded-2xl border border-line bg-panel p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Do clique ao resultado · {periodoNaFrase(periodo)}</h2>
        <BarrasDoFunil funil={funil} vocabulario={vocabulario} />
        <NotaDoQueFicouDeFora robos={analise.robos} repetidos={analise.repetidos} />
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Cliques por dia</h2>
        <CliquesPorDia porDia={analise.porDia} />
      </section>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <section className="space-y-3">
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
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold tracking-tight text-ink">De onde clicaram</h2>
          {analise.locais && analise.locais.length > 0 ? (
            <Distribuicao itens={analise.locais.slice(0, 6)} />
          ) : (
            <p className="text-corpo text-ink-mute">As cidades aparecem a partir dos próximos cliques.</p>
          )}
          {analise.locais?.length && analise.semLocal ? (
            <p className="text-apoio text-ink-mute">
              {analise.semLocal} {analise.semLocal === 1 ? "clique" : "cliques"} sem cidade (anteriores à medição ou não identificados).
            </p>
          ) : null}
        </section>
      </div>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Últimos cliques</h2>
          <span className="flex items-center gap-1.5 text-apoio text-ink-mute">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden /> Ao vivo
          </span>
        </div>
        <UltimosCliques
          recentes={analise.recentes}
          todos={busca.todos === "1"}
          hrefAlterna={`/anuncios/links/${link.id}${busca.todos === "1" ? "" : "?todos=1"}`}
        />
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
      <div className="flex h-40 items-end gap-[2px]" role="img" aria-label={`${contagem(total, "clique", "cliques")} de gente no período`}>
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

const FUSO = "America/Fortaleza";
const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });
const diaChave = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" });
const diaLongo = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, weekday: "long", day: "2-digit", month: "long" });

function rotuloDoDia(iso: string): string {
  const chave = diaChave.format(new Date(iso));
  if (chave === diaChave.format(new Date())) return "Hoje";
  if (chave === diaChave.format(new Date(Date.now() - 86_400_000))) return "Ontem";
  const texto = diaLongo.format(new Date(iso));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

const TIPO = {
  real: { rotulo: "Pessoa", ponto: "bg-accent" },
  repetido: { rotulo: "Repetido", ponto: "bg-ink-mute/50" },
  robo: { rotulo: "Robô / prévia", ponto: "bg-ink-mute/30" },
} as const;

/**
 * Os últimos cliques em tabela, agrupados por dia.
 *
 * Por padrão só aparecem as pessoas: robô e clique repetido não são o que se
 * quer ler aqui, e misturados eles escondiam quem de fato clicou. Um link
 * no rodapé mostra tudo, para quem quer conferir.
 */
function UltimosCliques({ recentes, todos, hrefAlterna }: { recentes: Analise["recentes"]; todos: boolean; hrefAlterna: string }) {
  const ocultos = recentes.filter((c) => c.tipo !== "real").length;
  const linhas = todos ? recentes : recentes.filter((c) => c.tipo === "real");
  if (recentes.length === 0) {
    return <p className="rounded-2xl border border-line bg-panel px-4 py-8 text-center text-corpo text-ink-mute">Nenhum clique neste período.</p>;
  }

  const grupos: { dia: string; cliques: typeof linhas }[] = [];
  for (const c of linhas) {
    const dia = rotuloDoDia(c.quando);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo?.dia === dia) ultimo.cliques.push(c);
    else grupos.push({ dia, cliques: [c] });
  }

  const navegador = (c: Analise["recentes"][number]) =>
    c.tipo === "robo" ? c.aplicativo : c.aplicativo === "Desconhecido" ? "Não informado" : c.aplicativo;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-panel">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[52rem] text-apoio">
          <thead>
            <tr className="border-b border-line text-left text-rotulo uppercase tracking-wide text-ink-mute">
              <th className="w-20 px-4 py-2.5 font-medium">Hora</th>
              <th className="w-36 px-3 py-2.5 font-medium">Quem</th>
              <th className="px-3 py-2.5 font-medium">Local</th>
              <th className="px-3 py-2.5 font-medium">Origem</th>
              <th className="px-3 py-2.5 font-medium">Aplicativo</th>
              <th className="w-40 px-3 py-2.5 font-medium">Aparelho</th>
              <th className="px-4 py-2.5 text-right font-medium">Resultado</th>
            </tr>
          </thead>
          {grupos.map((grupo) => (
            <tbody key={grupo.dia}>
              <tr className="bg-panel-soft/60">
                <th colSpan={7} scope="colgroup" className="px-4 py-1.5 text-left text-rotulo font-semibold text-ink-soft">
                  {grupo.dia} <span className="font-normal text-ink-mute">· {grupo.cliques.length} {grupo.cliques.length === 1 ? "clique" : "cliques"}</span>
                </th>
              </tr>
              {grupo.cliques.map((c) => (
                <tr key={c.id} className={`border-t border-line/60 ${c.tipo === "real" ? "" : "text-ink-mute opacity-70"}`}>
                  <td className="px-4 py-2.5 tabular-nums text-ink-soft" title={dataCompleta(c.quando)}>
                    {hora.format(new Date(c.quando))}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="inline-flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${TIPO[c.tipo].ponto}`} aria-hidden />
                      {TIPO[c.tipo].rotulo}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-ink-soft">{c.tipo === "robo" ? "—" : c.local ?? <span className="text-ink-mute">—</span>}</td>
                  <td className="max-w-[16rem] px-3 py-2.5">
                    <OrigemDoClique c={c} />
                  </td>
                  <td className="px-3 py-2.5 text-ink-soft">{navegador(c)}</td>
                  <td className="px-3 py-2.5 text-ink-soft">
                    {c.tipo === "robo" || c.aparelho === "Desconhecido" ? (
                      "—"
                    ) : (
                      <>
                        {c.aparelho}
                        {c.sistema ? <span className="block text-rotulo text-ink-mute">{c.sistema}</span> : null}
                      </>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {c.lead ? (
                      <Link
                        href={`/vendas/contato/${c.lead.id}`}
                        className="focus-ring inline-flex max-w-[16rem] items-center gap-1.5 truncate rounded-full bg-accent/15 px-2.5 py-0.5 font-medium text-ink hover:bg-accent/25"
                      >
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                        <span className="truncate">Conversa{c.lead.nome ? ` com ${c.lead.nome}` : ""}</span>
                      </Link>
                    ) : c.tipo === "real" ? (
                      <span className="text-ink-mute">Não mandou mensagem</span>
                    ) : (
                      <span className="text-ink-mute">Fora da conta</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      {linhas.length === 0 ? <p className="px-4 py-6 text-center text-corpo text-ink-mute">Só robôs e cliques repetidos neste período.</p> : null}
      {ocultos > 0 ? (
        <div className="border-t border-line/70 px-4 py-2.5 text-apoio text-ink-mute">
          {todos ? "Mostrando também robôs e repetidos." : `${ocultos} ${ocultos === 1 ? "acesso de robô ou repetido oculto" : "acessos de robô ou repetidos ocultos"}.`}{" "}
          <Link href={hrefAlterna} scroll={false} className="focus-ring rounded font-medium text-ink-soft underline underline-offset-2 hover:text-ink">
            {todos ? "Mostrar só pessoas" : "Mostrar todos"}
          </Link>
        </div>
      ) : null}
    </div>
  );
}

/**
 * De onde a pessoa veio, com o que o clique trouxe: anúncio, campanha, termo
 * buscado no Google, o site anterior. Mostra só o que existe.
 */
function OrigemDoClique({ c }: { c: Analise["recentes"][number] }) {
  const principal = c.veioDeAnuncio ? `Anúncio do ${c.veioDeAnuncio}` : c.origem ? c.origem : c.site ? c.site : null;
  const detalhes = [
    c.campanha ? `Campanha: ${c.campanha}` : null,
    c.termo ? `Buscou: “${c.termo}”` : null,
    c.conteudo ? `Peça: ${c.conteudo}` : null,
    c.meio && !c.veioDeAnuncio ? `Meio: ${c.meio}` : null,
    c.site && principal !== c.site ? `Veio de ${c.site}` : null,
  ].filter(Boolean) as string[];
  if (!principal && detalhes.length === 0) return <span className="text-ink-mute">Direto</span>;
  return (
    <span className="block min-w-0" title={[principal, ...detalhes].filter(Boolean).join("\n")}>
      <span className="block truncate text-ink-soft">{principal ?? "Direto"}</span>
      {detalhes.length ? <span className="block truncate text-rotulo text-ink-mute">{detalhes.join(" · ")}</span> : null}
    </span>
  );
}
