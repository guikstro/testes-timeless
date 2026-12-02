import Link from "next/link";
import { nomeLegivelDaCampanha } from "@/lib/campanhas/nome-legivel";
import { contagem, custo, reais, Tom } from "@/lib/campanhas/resultado";
import { NomeDoCanal } from "../campanhas/previa-do-anuncio";
import type { LinhaDeCampanha } from "../campanhas/linhas-por-resultado";

const TOM: Record<Tom, string> = {
  bom: "bg-success-soft text-success",
  atencao: "bg-warning-soft text-warning",
  ruim: "bg-danger-soft text-danger",
  neutro: "bg-panel-soft text-ink-soft",
};

/**
 * Para onde o dinheiro do período foi, campanha por campanha: quanto levou,
 * que fatia do total isso é, o que trouxe de volta e se está valendo.
 * A barra mostra a fatia do investimento; o resultado vem na unidade de cada
 * campanha, para nunca somar venda com visualização.
 */
export function ParaOndeFoi({ linhas }: { linhas: LinhaDeCampanha[] }) {
  const total = linhas.reduce((s, l) => s + l.gastoCentavos, 0);
  if (total === 0) return null;
  const ordenadas = [...linhas].filter((l) => l.gastoCentavos > 0).sort((a, b) => b.gastoCentavos - a.gastoCentavos);

  return (
    <section aria-labelledby="para-onde-foi" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="para-onde-foi" className="font-display text-xl font-semibold tracking-tight text-ink">
          Para onde foi o dinheiro
        </h2>
        <Link href="/campanhas" className="focus-ring rounded text-corpo font-medium text-accent hover:underline">
          Ver campanhas em detalhe
        </Link>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
        {ordenadas.map((linha) => {
          const fatia = linha.gastoCentavos / total;
          const { resultado } = linha;
          return (
            <li key={linha.id} className="grid gap-3 px-5 py-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1.3fr)] md:items-center md:gap-6">
              <div className="min-w-0">
                <p className="truncate text-corpo font-semibold text-ink" title={linha.nome}>
                  {nomeLegivelDaCampanha(linha.nome)}
                </p>
                <div className="mt-1 text-apoio text-ink-mute">
                  <NomeDoCanal plataforma={linha.plataforma} />
                </div>
              </div>

              <div>
                <p className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-destaque font-semibold tabular-nums text-ink">{reais(linha.gastoCentavos)}</span>
                  <span className="text-apoio tabular-nums text-ink-mute">{Math.round(fatia * 100)}% do total</span>
                </p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-panel-soft" aria-hidden>
                  <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(2, fatia * 100)}%` }} />
                </div>
              </div>

              <div className="min-w-0">
                <p className="text-corpo text-ink">
                  {resultado.valor === null ? (
                    <span className="text-ink-mute">Resultado não informado</span>
                  ) : (
                    <span className="font-semibold tabular-nums">{contagem(resultado.valor, resultado.unidade[0], resultado.unidade[1])}</span>
                  )}
                  {resultado.custoCentavos !== null ? (
                    <span className="text-ink-mute"> · {custo(resultado.custoCentavos)} cada</span>
                  ) : null}
                </p>
                {resultado.conclusao ? (
                  <span className={`mt-1.5 inline-flex rounded-full px-2 py-0.5 text-apoio font-medium ${TOM[resultado.conclusao.tom]}`}>
                    {resultado.conclusao.texto}
                  </span>
                ) : (
                  <p className="mt-0.5 truncate text-apoio text-ink-mute">{resultado.detalhe}</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
