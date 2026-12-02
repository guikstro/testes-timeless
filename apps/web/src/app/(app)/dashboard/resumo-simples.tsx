import { CountUp } from "@/components/ui/count-up";
import { Info } from "@/components/ui/info";
import { textos } from "@/lib/copy/pt-BR";
import { variacao } from "@/lib/copy/numeros";
import type { Frescor } from "@/components/ui/frescor";
import type { Recomendacao } from "@/lib/inicio/o-que-fazer";
import { Suspense } from "react";
import { Dinheiro, FaixaDeSaude, OQueFazer, Verba } from "./inicio/blocos";
import { OQueFazerComIa } from "./inicio/o-que-fazer-com-ia";
import { Fluxo } from "./inicio/fluxo";
import { GraficoComparado } from "./inicio/grafico-comparado";
import type { Vocabulario } from "@/lib/vocabulario";
import Link from "next/link";
import type { Overview } from "./tipos";
import { plural } from "./tipos";

/**
 * A primeira tela do dashboard, para quem não entende de anúncio nem de funil.
 *
 * Pouca coisa de primeira, o resto aos poucos. O número grande responde "o
 * mês está bom?", os três pequenos dão o contexto, e a faixa escura diz o que
 * fazer agora. Jornada, origem e anúncios ficam em "Ver mais", e o relatório
 * completo (as abas de antes) fica um clique adiante.
 */
export function ResumoSimples({
  overview,
  gastoCentavos,
  dias,
  periodoNaFrase,
  relatorioCompleto,
  esperando,
  anuncios,
  vocabulario,
  frescor = null,
  verba = null,
  recomendacoes = [],
  periodoDaIa,
}: {
  /** Meta e Google em dia? Só aparece no topo quando não. */
  frescor?: Frescor | null;
  /** O combinado do mês; null sem verba registrada. */
  verba?: { saldoCentavos: number; acabaEm: string | null; consumidoPorCento: number | null } | null;
  /** "O que fazer": até três avisos. */
  recomendacoes?: Recomendacao[];
  /** O período em uso, para a leitura da IA no "O que fazer". Sem ele, só as regras. */
  periodoDaIa?: { de: string; ate: string };
  overview: Overview;
  /** As palavras do negócio do cliente (contrato, paciente, pedido...). */
  vocabulario: Vocabulario;
  /** Gasto em anúncios no período; null quando não há conta de anúncios ligada. */
  gastoCentavos: number | null;
  dias: number;
  /** "nos últimos 30 dias", "em novembro": o período escolhido dentro da frase. */
  periodoNaFrase: string;
  relatorioCompleto: string;
  /** Quem espera resposta há mais de 30 minutos; null quando a contagem não carregou. */
  esperando: { quantos: number; mais: boolean } | null;
  /** O que os anúncios fizeram no período; null quando não há conta de anúncios ligada. */
  anuncios: { campanhas: number; cliques: number | null; gastoCentavos: number } | null;
}) {
  const { totals, comparacao, atendimento, byOrigin, metricas } = overview;
  const antes = overview.metricasAnteriores ?? null;
  const clientes = metricas.clientes;
  const anterior = comparacao.clientes.anterior;
  // O número principal são as conversas com origem comprovada (anúncio e
  // link). Quem escreveu direto aparece à parte, sem inflar o resultado.
  const rastreadas = metricas.conversasRastreadas;
  const diretas = metricas.conversasDiretas;
  const investido = metricas.investidoCentavos > 0 ? metricas.investidoCentavos : gastoCentavos;
  const custoPorConversa = metricas.custoPorConversaCentavos;
  const periodo = periodoNaFrase;

  return (
    <div className="mx-auto max-w-3xl">
      {/* 1. Saúde: só quando algo não está em dia. */}
      <div className="space-y-2">
        <FaixaDeSaude frescor={frescor} />
        <FaixaDeAnuncios anuncios={anuncios} contatos={totals.leads} />
      </div>
      <section className="py-6 text-center sm:py-10">
        {/*
          O número grande é o que responde "as campanhas estão trazendo gente?".
          Enquanto ninguém virou cliente, um zero gigante só desanima e não
          informa: nesse caso o destaque é quem chamou, e os clientes ficam na
          linha de baixo, onde o zero é só mais um dado.
        */}
        <p className="font-display text-[5.5rem] font-semibold leading-none tracking-[-0.04em] text-ink sm:text-[7rem]">
          <CountUp value={clientes > 0 ? clientes : rastreadas} />
        </p>
        {/* Três linhas e nada mais: o número, o que ele é (com ⓘ) e a comparação. */}
        <p className="mt-3 text-lg text-ink">
          {clientes > 0
            ? `${clientes === 1 ? "novo cliente" : "novos clientes"} ${periodo}`
            : `${rastreadas === 1 ? "conversa veio" : "conversas vieram"} dos anúncios e links ${periodo}`}
          <Info
            texto={
              clientes > 0
                ? textos.inicio.oQueEhCliente(vocabulario)
                : textos.inicio.semClienteAinda(vocabulario, diretas)
            }
          />
        </p>
        <Comparacao
          atual={clientes > 0 ? clientes : totals.leads}
          anterior={clientes > 0 ? anterior : comparacao.leads.anterior}
          referencia={dias === 1 ? "ontem" : "período anterior"}
        />
      </section>

      {/* Fase 4.2: dinheiro → urgência → o que fazer → verba → gráfico. */}
      <Dinheiro
        investido={investido ?? 0}
        investidoAntes={antes?.investidoCentavos ?? null}
        custoPorCliente={metricas.custoPorClienteCentavos}
        custoPorClienteAntes={antes?.custoPorClienteCentavos ?? null}
        receita={metricas.receitaConfirmadaCentavos}
        receitaAntes={antes?.receitaConfirmadaCentavos ?? null}
        referencia={dias === 1 ? "ontem" : "período anterior"}
      />

      {esperando ? <FaixaDeEspera aguardando={esperando.quantos} mais={esperando.mais} /> : null}

      <div className="mt-8 space-y-6">
        {periodoDaIa ? (
          <Suspense fallback={<OQueFazer itens={recomendacoes} />}>
            <OQueFazerComIa regras={recomendacoes} de={periodoDaIa.de} ate={periodoDaIa.ate} />
          </Suspense>
        ) : (
          <OQueFazer itens={recomendacoes} />
        )}
        {verba ? <Verba saldoCentavos={verba.saldoCentavos} acabaEm={verba.acabaEm} consumidoPorCento={verba.consumidoPorCento} /> : null}
        <GraficoComparado atual={overview.daily} anterior={overview.dailyAnterior ?? null} referencia={dias === 1 ? "ontem" : "período anterior"} />
      </div>

      <details className="group mt-8">
        <summary className="focus-ring mx-auto flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-full border border-line bg-panel px-4 py-2 text-corpo font-medium text-ink-soft transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">Ver mais</span>
          <span className="hidden group-open:inline">Ver menos</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden>
            <path d="M6 9l6 6 6-6" />
          </svg>
        </summary>

        <div className="mt-8 space-y-4">
          <Fluxo
            etapas={[
              { rotulo: "chamaram", valor: totals.leads },
              { rotulo: "foram atendidas", valor: atendimento.respondidos },
              { rotulo: "eram oportunidades reais", valor: totals.qualified },
              { rotulo: "viraram clientes", valor: clientes },
            ]}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <DeOndeVem origens={byOrigin} />
            <Anuncios
              gastoCentavos={investido}
              custoPorConversa={custoPorConversa}
              custoPorCliente={metricas.custoPorClienteCentavos}
            />
          </div>

          <div className="pt-4 text-center">
            <Link href={relatorioCompleto} className="focus-ring rounded text-corpo font-medium text-accent hover:underline">
              Abrir relatório completo
            </Link>
          </div>
        </div>
      </details>
    </div>
  );
}

function Comparacao({ atual, anterior, referencia }: { atual: number; anterior: number; referencia: string }) {
  const v = variacao(atual, anterior, referencia);
  if (!v) return null;
  const cor = v.sentido === "sobe" ? "text-success" : v.sentido === "desce" ? "text-danger" : "text-ink-mute";
  return <p className={`mt-3 text-corpo font-medium tabular-nums ${cor}`}>{v.texto}</p>;
}

/**
 * O que os anúncios estão fazendo, em duas frases quando algo está errado.
 *
 * Sem isto, campanha parada e campanha ruim ficam iguais na tela: um zero.
 * Só aparece quando há o que dizer; com tudo andando, não ocupa lugar.
 */
function FaixaDeAnuncios({ anuncios, contatos }: { anuncios: { campanhas: number; cliques: number | null; gastoCentavos: number } | null; contatos: number }) {
  if (!anuncios || anuncios.campanhas === 0) return null;

  let titulo: string | null = null;
  let detalhe = "";
  if (anuncios.gastoCentavos === 0) {
    titulo = "Os anúncios não gastaram nada neste período";
    detalhe = "Confira o saldo da conta e se os anúncios estão aprovados no Google Ads.";
  } else if ((anuncios.cliques ?? 0) >= 10 && contatos === 0) {
    titulo = `${anuncios.cliques} cliques e nenhum contato no WhatsApp`;
    detalhe = "Vale testar o botão da página e conferir se o WhatsApp está conectado.";
  }
  if (!titulo) return null;

  return (
    <Link
      href="/ajustes/conexoes"
      className="focus-ring flex items-start gap-3 rounded-2xl border border-warning-line bg-warning-soft px-5 py-4 transition-opacity hover:opacity-95"
    >
      <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-warning" aria-hidden />
      <p className="flex-1 text-destaque text-ink">
        <span className="font-semibold">{titulo}.</span> <span className="text-ink-soft">{detalhe}</span>
      </p>
      <span className="shrink-0 text-corpo font-medium text-accent">Ver</span>
    </Link>
  );
}

/** O que precisa de ação agora. Escura de propósito: é a única coisa da tela que pede para alguém se mexer. */
function FaixaDeEspera({ aguardando, mais }: { aguardando: number; mais: boolean }) {
  if (aguardando === 0) {
    return (
      <div className="mt-8 flex items-center gap-3 rounded-2xl border border-success-line bg-success-soft px-5 py-4">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-success" aria-hidden />
        <p className="text-destaque text-ink">Ninguém esperando resposta há mais de 30 minutos.</p>
      </div>
    );
  }
  return (
    <Link
      href="/vendas/conversas?filtro=awaiting"
      className="focus-ring mt-8 flex items-center gap-3 rounded-2xl bg-ink px-5 py-4 text-canvas transition-opacity hover:opacity-95"
    >
      {/* Pulso sutil: é a única coisa da tela que pede para alguém se mexer. */}
      <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden>
        <span className="absolute inline-flex h-full w-full rounded-full bg-warning-line opacity-60 motion-safe:animate-ping [animation-duration:2s]" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-warning-line" />
      </span>
      <p className="flex-1 text-destaque">
        <span className="font-semibold">
          {mais ? "Mais de " : ""}
          {plural(aguardando, "pessoa", "pessoas")}
        </span>{" "}
        {aguardando === 1 && !mais ? "está esperando" : "estão esperando"} resposta há mais de 30 minutos
      </p>
      <span className="text-corpo font-medium text-accent">Responder</span>
    </Link>
  );
}

/** Nomes que qualquer pessoa entende, no lugar dos rótulos técnicos da atribuição. */
function nomeDaOrigem(chave: string, rotulo: string): string {
  if (chave === "meta_ctwa") return "Anúncio no Facebook/Instagram";
  if (chave === "unknown") return "Sem origem identificada";
  if (chave === "link:sem-nome") return "Link rastreável";
  return rotulo;
}

function DeOndeVem({ origens }: { origens: Overview["byOrigin"] }) {
  const linhas = origens.slice(0, 4);
  return (
    <section className="surface p-5">
      <h2 className="font-display text-lg font-semibold tracking-tight text-ink">De onde vêm</h2>
      {linhas.length === 0 ? (
        <p className="mt-3 text-corpo text-ink-mute">Nenhum contato no período.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {linhas.map((origem) => (
            <li key={origem.key} className={`flex items-baseline justify-between gap-3 text-corpo ${origem.key === "unknown" ? "text-ink-mute" : "text-ink"}`}>
              <span className="truncate">{nomeDaOrigem(origem.key, origem.label)}</span>
              <span className="shrink-0 tabular-nums">
                {origem.leads}, <span className={origem.clientes > 0 ? "text-accent" : ""}>{plural(origem.clientes, "cliente", "clientes")}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Anuncios({
  gastoCentavos,
  custoPorConversa,
  custoPorCliente,
}: {
  gastoCentavos: number | null;
  custoPorConversa: number | null;
  custoPorCliente: number | null;
}) {
  return (
    <section className="surface p-5">
      <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Anúncios</h2>
      {gastoCentavos === null || gastoCentavos === 0 ? (
        <p className="mt-3 text-corpo text-ink-mute">
          Sem gasto em anúncios no período, ou a conta de anúncios não está conectada.
        </p>
      ) : (
        <>
          <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink">{reais(gastoCentavos)}</p>
          <p className="text-apoio text-ink-mute">investidos no período</p>
          <p className="mt-3 text-corpo text-ink-soft">
            {custoPorConversa !== null ? <>Cada conversa de anúncio custou <span className="font-medium text-ink">{reais(custoPorConversa)}</span>. </> : null}
            {custoPorCliente !== null ? <>Cada cliente, <span className="font-medium text-ink">{reais(custoPorCliente)}</span>.</> : null}
          </p>
        </>
      )}
    </section>
  );
}

/** Reais sem centavos: numa tela de resumo, "R$ 1.200" lê mais rápido que "R$ 1.200,00". */
function reais(centavos: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(centavos / 100);
}
