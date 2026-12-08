import Link from "next/link";
import { Suspense } from "react";
import { RotuloDaSecao } from "@/components/ui/rotulo-da-secao";
import type { Frescor } from "@/components/ui/frescor";
import { formatDuration } from "@/lib/duration";
import {
  cliquesDaJornada,
  fatiasDeOrigem,
  linhasDoFunil,
  montaCartoes,
  montaJornada,
  tituloDosGraficos,
} from "@/lib/inicio/inicio-novo";
import type { Recomendacao } from "@/lib/inicio/o-que-fazer";
import type {
  CampanhaDoInicio,
  Cartao,
  FraseDoTopo,
} from "@/lib/inicio/leitura-simples";
import { tempoRelativo } from "@/lib/relative-time";
import type { Overview } from "../tipos";
import { OQueFazer } from "./blocos";
import {
  CartoesComLinha,
  ContatosPorDia,
  FunilEmBarras,
  Legenda,
  LinksRastreaveis,
  MedidorDeAtendimento,
  RoscaDeOrigem,
} from "./graficos-do-inicio";
import { HeroDoInicio } from "./hero-do-inicio";
import { OQueFazerComIa } from "./o-que-fazer-com-ia";

export interface LinkDoInicio {
  id: string;
  nome: string;
  cliques: number;
  conversas: number;
}

/**
 * O Início da Fase 7A, no desenho aprovado do protótipo: a mesa com a frase,
 * a jornada do anúncio ao cliente e a Sky; o que fazer; e os números do
 * período em gráficos. Tudo com os números da camada única (`metricas`).
 */
export function InicioNovo({
  overview,
  frase,
  funciona,
  trocar,
  campanhas,
  recomendacoes,
  periodoDaIa,
  frescor,
  links,
  rotuloDoPeriodo,
  hoje,
  aoVivo,
  ate,
  relatorioCompleto,
  anuncios,
  todosOsLinks,
  podePerguntar,
}: {
  overview: Overview;
  frase: FraseDoTopo;
  funciona: Cartao | null;
  trocar: Cartao | null;
  campanhas: CampanhaDoInicio[];
  recomendacoes: Recomendacao[];
  periodoDaIa: { de: string; ate: string };
  frescor: Frescor | null;
  links: LinkDoInicio[] | null;
  rotuloDoPeriodo: string;
  /** O período é só hoje: o anterior é ontem. */
  hoje: boolean;
  /** O período chega até hoje: a etiqueta diz "Ao vivo". */
  aoVivo: boolean;
  /** Último dia do período, AAAA-MM-DD. */
  ate: string;
  relatorioCompleto: string;
  anuncios: string;
  todosOsLinks: string;
  podePerguntar: boolean;
}) {
  const m = overview.metricas;
  const jornada = montaJornada(m);
  const cliques = cliquesDaJornada(m);
  const atendimento = overview.atendimento;

  const dias = overview.daily.map(
    (d) => `${d.date.slice(8, 10)}/${d.date.slice(5, 7)}`,
  );
  const gastoPorDia = new Map(
    (overview.gastoDiario ?? []).map((g) => [g.date.slice(0, 10), g.centavos]),
  );
  const gasto = overview.daily.map(
    (d) => gastoPorDia.get(d.date.slice(0, 10)) ?? 0,
  );
  const cartoes = montaCartoes(
    m,
    overview.metricasAnteriores ?? null,
    overview.daily,
    gasto,
  );
  const anterior = overview.dailyAnterior?.length
    ? overview.dailyAnterior.map((d) => d.leads)
    : null;
  const rotuloDoAnterior = hoje ? "Ontem" : "Período anterior";

  const qualificados = campanhas.reduce((s, c) => s + (c.qualificados ?? 0), 0);
  const funil = linhasDoFunil([
    {
      nome:
        cliques.rotulo === "cliques reais"
          ? "Cliques reais"
          : "Cliques no anúncio",
      valor: cliques.valor,
    },
    { nome: "Conversas de anúncio", valor: m.conversasDeAnuncio },
    // O interesse real vem só das campanhas com etapa marcada; quando fica
    // abaixo dos clientes, a etapa não foi marcada e a linha confundiria.
    ...(qualificados >= m.clientesDeAnuncio
      ? [{ nome: "Interesse real", valor: qualificados }]
      : []),
    { nome: "Clientes de anúncio", valor: m.clientesDeAnuncio },
  ]);

  const alertas = frescorComProblema(frescor);
  const tempo = formatDuration(atendimento.medianaPrimeiraRespostaSegundos);
  const destaque = trocar
    ? { cartao: trocar, rotulo: "Precisa trocar", tom: "danger" as const }
    : funciona
      ? {
          cartao: funciona,
          rotulo: "Está funcionando",
          tom: "success" as const,
        }
      : null;

  return (
    <div className="pt-2">
      <HeroDoInicio
        frase={frase}
        alertas={alertas}
        miniNumeros={[
          {
            valor: cliques.valor.toLocaleString("pt-BR"),
            rotulo: cliques.rotulo,
          },
          {
            valor:
              atendimento.medianaPrimeiraRespostaSegundos === null
                ? "—"
                : tempo,
            rotulo: "para responder",
          },
          {
            valor: atendimento.aguardando.toLocaleString("pt-BR"),
            rotulo: "esperando você",
          },
        ]}
        jornada={jornada}
        etiqueta={{
          aoVivo,
          texto: `${aoVivo ? "Ao vivo" : "Até"} · ${ate.slice(8, 10)}/${ate.slice(5, 7)}`,
        }}
        podePerguntar={podePerguntar}
      />

      <div
        className={`mt-[18px] grid gap-4 ${destaque ? "lg:grid-cols-2" : ""}`}
      >
        {destaque ? (
          <div className="rounded-[22px] border border-line bg-panel px-6 py-[22px]">
            <Capitulo numero="02">O que fazer</Capitulo>
            <RotuloDaSecao as="p" tom={destaque.tom} className="mt-5 w-full">
              {destaque.rotulo}
            </RotuloDaSecao>
            <h3 className="mb-1.5 mt-3 text-lg font-medium leading-snug text-ink">
              {destaque.cartao.frase}
            </h3>
            <p className="text-sm text-ink-mute">
              {destaque.cartao.explicacao}
            </p>
            <Link
              href={anuncios}
              className="focus-ring mt-3 inline-block rounded text-sm font-medium text-accent hover:underline"
            >
              {trocar ? "Rever o anúncio" : "Ver o anúncio"}
            </Link>
          </div>
        ) : null}
        <div className="rounded-[22px] border border-line bg-panel px-6 py-[22px]">
          {destaque ? null : (
            <div className="mb-5">
              <Capitulo numero="02">O que fazer</Capitulo>
            </div>
          )}
          <Suspense
            fallback={
              <OQueFazer
                itens={recomendacoes}
                titulo="Para hoje"
                solto
                vazio="Nada pendente por agora."
              />
            }
          >
            <OQueFazerComIa
              regras={recomendacoes}
              de={periodoDaIa.de}
              ate={periodoDaIa.ate}
              titulo="Para hoje"
              solto
              vazio="Nada pendente por agora."
            />
          </Suspense>
        </div>
      </div>

      <section className="mt-10" aria-label="Números do período">
        <div className="mb-3.5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <Capitulo numero="03">Números</Capitulo>
            <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink">
              {tituloDosGraficos(rotuloDoPeriodo, hoje)}
            </h2>
          </div>
          <Legenda anterior={rotuloDoAnterior} />
        </div>

        <CartoesComLinha cartoes={cartoes} />

        <div className="mt-3.5 grid gap-3.5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <ContatosPorDia
            dias={dias}
            atual={overview.daily.map((d) => d.leads)}
            anterior={anterior}
            rotuloDoAnterior={rotuloDoAnterior}
          />
          <RoscaDeOrigem fatias={fatiasDeOrigem(overview.byOrigin)} />
        </div>

        <div className="mt-3.5 grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          <FunilEmBarras linhas={funil} />
          <MedidorDeAtendimento
            respondidos={atendimento.respondidos}
            semResposta={atendimento.semResposta}
            aguardando={atendimento.aguardando}
            tempo={
              atendimento.medianaPrimeiraRespostaSegundos === null ? "—" : tempo
            }
          />
          <LinksRastreaveis
            links={(links ?? []).slice(0, 5)}
            todos={todosOsLinks}
          />
        </div>

        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
          <Link
            href={relatorioCompleto}
            className="focus-ring rounded text-corpo font-medium text-accent hover:underline"
          >
            Abrir o relatório completo
          </Link>
          <Link
            href={anuncios}
            className="focus-ring rounded text-corpo font-medium text-ink-soft hover:text-ink hover:underline"
          >
            Ver todos os anúncios
          </Link>
        </div>
      </section>
    </div>
  );
}

function Capitulo({
  numero,
  children,
}: {
  numero: string;
  children: React.ReactNode;
}) {
  return (
    <span className="font-mono text-[11.5px] uppercase tracking-[0.14em] text-ink-mute">
      <b className="mr-2.5 rounded-md border border-line px-1.5 py-0.5 font-medium text-ink">
        {numero}
      </b>
      {children}
    </span>
  );
}

/** As conexões com problema, na frase curta do rótulo. */
function frescorComProblema(frescor: Frescor | null): string[] {
  if (!frescor) return [];
  return [
    { nome: "Meta", f: frescor.meta },
    { nome: "Google Ads", f: frescor.google },
  ]
    .filter((x) => x.f && x.f.estado !== "em-dia")
    .map(({ nome, f }) =>
      f!.estado === "falha"
        ? `${nome} com falha na conexão`
        : f!.atualizadoEm
          ? `${nome} sem atualizar ${tempoRelativo(f!.atualizadoEm)}`
          : `${nome} ainda sem leitura`,
    );
}
