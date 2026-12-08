import Link from "next/link";
import { Suspense } from "react";
import { RotuloDaSecao } from "@/components/ui/rotulo-da-secao";
import { PerguntaDoInicio } from "@/components/assistente/pergunta-do-inicio";
import type { Frescor } from "@/components/ui/frescor";
import { reais } from "@/lib/campanhas/resultado";
import type { Recomendacao } from "@/lib/inicio/o-que-fazer";
import { type CampanhaDoInicio, type Cartao, type FraseDoTopo, maiorPerda } from "@/lib/inicio/leitura-simples";
import type { DailyPoint } from "../leads-area-chart";
import { FaixaDeSaude, OQueFazer } from "./blocos";
import { GraficoComparado } from "./grafico-comparado";
import { OQueFazerComIa } from "./o-que-fazer-com-ia";

/**
 * O Início da Fase 6C: uma frase, o anúncio que funciona, o que precisa
 * trocar e o que fazer hoje. Os números ficam dentro dos cartões e em "Ver
 * todos os anúncios e números", para quem quiser ir a fundo.
 */
export function InicioSimples({
  frase,
  funciona,
  trocar,
  campanhas,
  recomendacoes,
  periodoDaIa,
  frescor,
  diario,
  diarioAnterior,
  referencia,
  relatorioCompleto,
  anuncios,
  podePerguntar = true,
}: {
  frase: FraseDoTopo;
  funciona: Cartao | null;
  trocar: Cartao | null;
  campanhas: CampanhaDoInicio[];
  recomendacoes: Recomendacao[];
  periodoDaIa: { de: string; ate: string };
  frescor: Frescor | null;
  diario: DailyPoint[];
  diarioAnterior: DailyPoint[] | null;
  referencia: string;
  relatorioCompleto: string;
  /** Link para a tela de anúncios no mesmo período. */
  anuncios: string;
  /** A pergunta usa a mesma barra do topo, que só existe para quem vê as conversas. */
  podePerguntar?: boolean;
}) {
  return (
    <div className="max-w-4xl">
      <FaixaDeSaude frescor={frescor} />

      <FraseDoInicio frase={frase} />

      {podePerguntar ? <PerguntaDoInicio /> : null}

      {funciona || trocar ? (
        <section className="mt-8 space-y-3" aria-label="Seus anúncios">
          {funciona ? <CartaoDoAnuncio tipo="funciona" cartao={funciona} anuncios={anuncios} aberto /> : null}
          {trocar ? <CartaoDoAnuncio tipo="trocar" cartao={trocar} anuncios={anuncios} /> : null}
        </section>
      ) : null}

      <div className="mt-8">
        <Suspense fallback={<OQueFazer itens={recomendacoes} titulo="Para hoje" />}>
          <OQueFazerComIa regras={recomendacoes} de={periodoDaIa.de} ate={periodoDaIa.ate} titulo="Para hoje" />
        </Suspense>
      </div>

      <details className="group mt-10">
        <summary className="focus-ring inline-flex cursor-pointer list-none items-center gap-1.5 rounded text-corpo font-medium text-ink-soft hover:text-ink [&::-webkit-details-marker]:hidden">
          Ver todos os anúncios e números
          <Seta />
        </summary>
        <div className="mt-4 space-y-6">
          {campanhas.length > 0 ? <TabelaDeAnuncios campanhas={campanhas} /> : null}
          <GraficoComparado atual={diario} anterior={diarioAnterior} referencia={referencia} />
          <Link
            href={relatorioCompleto}
            className="focus-ring inline-block rounded text-corpo font-medium text-accent hover:underline"
          >
            Abrir o relatório completo
          </Link>
        </div>
      </details>
    </div>
  );
}

/** A frase grande do Início. Vem sempre primeiro, com ou sem medição. */
export function FraseDoInicio({ frase }: { frase: FraseDoTopo }) {
  return (
    <section className="pt-6 sm:pt-10">
      <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
        {frase.antes}
        {frase.destaque ? <span className="text-accent">{frase.destaque}</span> : null}
        {frase.depois}
      </h1>
      {frase.apoio ? <p className="mt-3 text-lg text-ink-soft">{frase.apoio}</p> : null}
    </section>
  );
}

const ESTILO = {
  funciona: {
    rotulo: "Está funcionando",
    abrir: "Ver por quê",
    tom: "success",
  },
  trocar: {
    rotulo: "Precisa trocar",
    abrir: "Ver detalhes",
    tom: "danger",
  },
} as const;

export function CartaoDoAnuncio({
  tipo,
  cartao,
  anuncios,
  aberto = false,
}: {
  tipo: keyof typeof ESTILO;
  cartao: Cartao;
  /** Link para a tela de anúncios. Sem ele (na própria tela de Anúncios), o botão sai. */
  anuncios?: string;
  aberto?: boolean;
}) {
  const estilo = ESTILO[tipo];
  const c = cartao.campanha;
  const passos = [
    { valor: c.cliques, rotulo: "clicaram no anúncio" },
    { valor: c.conversas, rotulo: "chamaram no WhatsApp" },
    { valor: c.qualificados, rotulo: "tinham interesse real" },
    { valor: c.clientes, rotulo: "viraram clientes" },
  ].filter((p, i) => i > 0 || p.valor !== null);
  const perda = tipo === "trocar" ? maiorPerda(passos) : null;

  return (
    <details open={aberto} className="group overflow-hidden rounded-2xl border border-line bg-panel">
      <summary className="focus-ring grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-4 [&::-webkit-details-marker]:hidden">
        <span>
          <RotuloDaSecao as="span" tom={estilo.tom}>
            {estilo.rotulo}
          </RotuloDaSecao>
          <span className="mt-2 block text-lg font-medium leading-snug text-ink">{cartao.frase}</span>
        </span>
        <span className="flex items-center gap-1 whitespace-nowrap text-apoio text-ink-mute group-open:text-ink">
          <span className="hidden sm:inline">{estilo.abrir}</span>
          <Seta />
        </span>
      </summary>
      <div className="border-t border-line bg-panel-soft/50 px-5 py-5">
        <p className="max-w-2xl text-corpo text-ink-soft">{cartao.explicacao}</p>
        <ol
          className="mt-4 grid max-w-2xl grid-cols-2 overflow-hidden rounded-xl border border-line sm:grid-flow-col sm:grid-cols-none"
          aria-label="Caminho até o cliente"
        >
          {passos.map((p, i) => (
            <li
              key={p.rotulo}
              className={`border-line px-3 py-2.5 [&:not(:first-child)]:border-l ${i === perda ? "bg-danger-soft" : "bg-panel"}`}
            >
              <span className="block font-display text-xl font-semibold tabular-nums text-ink">
                {p.valor === null ? "—" : p.valor.toLocaleString("pt-BR")}
              </span>
              <span className="block text-rotulo text-ink-mute">{p.rotulo}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-apoio text-ink-mute">
          Investido: <span className="tabular-nums text-ink">{reais(c.gastoCentavos)}</span>
          {cartao.custoPorClienteCentavos !== null ? (
            <>
              {" · "}Cada cliente:{" "}
              <span className="tabular-nums text-ink">{reais(cartao.custoPorClienteCentavos)}</span>
            </>
          ) : null}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {anuncios ? (
            <Link
              href={anuncios}
              className="focus-ring rounded-xl border border-line bg-panel px-4 py-2 text-apoio font-medium text-ink hover:border-ink-mute"
            >
              {tipo === "funciona" ? "Ver o anúncio" : "Rever o anúncio"}
            </Link>
          ) : null}
          <Link
            href="/vendas/conversas"
            className="focus-ring rounded-xl border border-line bg-panel px-4 py-2 text-apoio font-medium text-ink hover:border-ink-mute"
          >
            Ver as conversas
          </Link>
        </div>
      </div>
    </details>
  );
}

function TabelaDeAnuncios({ campanhas }: { campanhas: CampanhaDoInicio[] }) {
  const linhas = [...campanhas].sort((a, b) => b.gastoCentavos - a.gastoCentavos);
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-panel">
      <table className="w-full text-apoio">
        <thead className="bg-panel-soft/60 text-left text-rotulo text-ink-mute">
          <tr>
            <th className="px-4 py-2.5 font-medium">Anúncio</th>
            <th className="px-4 py-2.5 text-right font-medium">Investido</th>
            <th className="px-4 py-2.5 text-right font-medium">Conversas</th>
            <th className="px-4 py-2.5 text-right font-medium">Clientes de anúncio</th>
            <th className="px-4 py-2.5 text-right font-medium">Cada cliente</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {linhas.map((c) => (
            <tr key={c.externalId}>
              <td className="px-4 py-3 text-ink">
                {c.nome}
                <span className="block text-rotulo text-ink-mute">
                  {c.plataforma === "GOOGLE" ? "Google Ads" : c.plataforma === "META" ? "Meta" : c.plataforma}
                </span>
              </td>
              <td className="px-4 py-3 text-right tabular-nums">{reais(c.gastoCentavos)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{c.conversas.toLocaleString("pt-BR")}</td>
              <td className="px-4 py-3 text-right tabular-nums">{c.clientes.toLocaleString("pt-BR")}</td>
              <td className="px-4 py-3 text-right tabular-nums">
                {c.clientes > 0 && c.gastoCentavos > 0 ? reais(Math.round(c.gastoCentavos / c.clientes)) : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Seta() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-3.5 w-3.5 transition-transform group-open:rotate-180"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      aria-hidden
    >
      <path d="m4 6 4 4 4-4" />
    </svg>
  );
}
