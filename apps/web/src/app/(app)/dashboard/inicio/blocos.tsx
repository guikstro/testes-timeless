import Link from "next/link";
import { RotuloDaSecao } from "@/components/ui/rotulo-da-secao";
import { variacao } from "@/lib/copy/numeros";
import { tempoRelativo } from "@/lib/relative-time";
import { formataDia } from "@/lib/periodo";
import type { Frescor } from "@/components/ui/frescor";
import type { Recomendacao } from "@/lib/inicio/o-que-fazer";

function reais(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
}

/**
 * Saúde das conexões, só quando há problema: com tudo em dia, não ocupa lugar.
 */
export function FaixaDeSaude({ frescor }: { frescor: Frescor | null }) {
  if (!frescor) return null;
  const fontes = [
    { nome: "Meta", f: frescor.meta },
    { nome: "Google Ads", f: frescor.google },
  ].filter((x) => x.f && x.f.estado !== "em-dia");
  if (fontes.length === 0) return null;

  return (
    <div className="space-y-2">
      {fontes.map(({ nome, f }) => (
        <Link
          key={nome}
          href="/ajustes/conexoes"
          className="focus-ring flex items-center gap-3 rounded-2xl border border-warning-line bg-warning-soft px-5 py-3 transition-opacity hover:opacity-95"
        >
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-amber-500"
            aria-hidden
          />
          <p className="flex-1 text-corpo text-ink">
            {f!.estado === "falha"
              ? `${nome} com falha na conexão`
              : f!.atualizadoEm
                ? `${nome} sem atualizar ${tempoRelativo(f!.atualizadoEm)}`
                : `${nome} ainda sem nenhuma leitura`}
          </p>
          <span className="shrink-0 text-corpo font-medium text-accent">
            Verificar
          </span>
        </Link>
      ))}
    </div>
  );
}

interface NumeroDoDinheiro {
  rotulo: string;
  valor: string;
  atual: number | null;
  anterior: number | null;
  /** Custo: cair é bom. */
  invertido?: boolean;
}

/**
 * O dinheiro em três números, cada um com o período anterior. Receita e
 * retorno só aparecem depois da 1ª venda com valor: antes disso, "0,00x" só
 * assusta.
 */
export function Dinheiro({
  investido,
  investidoAntes,
  custoPorCliente,
  custoPorClienteAntes,
  receita,
  receitaAntes,
  referencia,
}: {
  investido: number;
  investidoAntes: number | null;
  custoPorCliente: number | null;
  custoPorClienteAntes: number | null;
  receita: number;
  receitaAntes: number | null;
  referencia: string;
}) {
  if (investido <= 0 && receita <= 0) return null;
  const retorno = investido > 0 && receita > 0 ? receita / investido : null;
  const retornoAntes =
    investidoAntes && receitaAntes && investidoAntes > 0 && receitaAntes > 0
      ? receitaAntes / investidoAntes
      : null;

  const numeros: NumeroDoDinheiro[] = [];
  if (investido > 0)
    numeros.push({
      rotulo: "investido",
      valor: reais(investido),
      atual: investido,
      anterior: investidoAntes,
    });
  if (custoPorCliente !== null)
    numeros.push({
      rotulo: "por cliente de anúncio",
      valor: reais(custoPorCliente),
      atual: custoPorCliente,
      anterior: custoPorClienteAntes,
      invertido: true,
    });
  if (retorno !== null)
    numeros.push({
      rotulo: "de retorno",
      valor: `${retorno.toFixed(1).replace(".", ",")}x`,
      atual: retorno,
      anterior: retornoAntes,
    });
  if (numeros.length === 0) return null;

  return (
    <section
      className={`mx-auto grid max-w-2xl items-stretch divide-x divide-line text-center ${numeros.length === 3 ? "grid-cols-3" : numeros.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}
    >
      {numeros.map((n) => {
        const v =
          n.atual !== null && n.anterior !== null
            ? variacao(n.atual, n.anterior, referencia)
            : null;
        const bom =
          v && (n.invertido ? v.sentido === "desce" : v.sentido === "sobe");
        const ruim =
          v && (n.invertido ? v.sentido === "sobe" : v.sentido === "desce");
        return (
          <div key={n.rotulo} className="px-3 sm:px-6">
            <p className="font-display text-2xl font-semibold tracking-tight tabular-nums text-ink sm:text-3xl">
              {n.valor}
            </p>
            <p className="mt-0.5 text-apoio text-ink-mute">{n.rotulo}</p>
            {v && v.sentido !== "novo" ? (
              <p
                className={`mt-1 text-rotulo font-medium tabular-nums ${bom ? "text-success" : ruim ? "text-danger" : "text-ink-mute"}`}
              >
                {v.texto.replace(` vs. ${referencia}`, "")}
              </p>
            ) : null}
          </div>
        );
      })}
    </section>
  );
}

/** Até três avisos, cada um com o caminho para resolver. */
export function OQueFazer({
  itens,
  titulo = "O que fazer",
  solto = false,
  vazio,
}: {
  itens: Recomendacao[];
  titulo?: string;
  /** Dentro de um cartão: a lista sem a própria borda. */
  solto?: boolean;
  /** A frase quando não há nada a fazer; sem ela, o bloco some. */
  vazio?: string;
}) {
  if (itens.length === 0) {
    if (!vazio) return null;
    return (
      <section>
        <RotuloDaSecao as="h2" tom="success">
          {titulo}
        </RotuloDaSecao>
        <p className="mt-3 text-corpo text-ink-soft">{vazio}</p>
      </section>
    );
  }
  return (
    <section>
      <RotuloDaSecao as="h2">{titulo}</RotuloDaSecao>
      <ul
        className={
          solto
            ? "mt-3 divide-y divide-line"
            : "mt-3.5 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel"
        }
      >
        {itens.map((r) => (
          <li
            key={r.chave}
            className={`flex items-center gap-4 ${solto ? "py-3" : "px-5 py-3.5"}`}
          >
            <p className="flex-1 text-corpo text-ink">
              {r.texto}
              {r.daIa ? (
                <span
                  className="ml-2 align-middle text-rotulo text-ink-mute"
                  title="Leitura da IA sobre os números do período"
                >
                  IA
                </span>
              ) : null}
            </p>
            {r.acao ? (
              <Link
                href={r.acao.href}
                className="focus-ring shrink-0 rounded text-corpo font-medium text-accent hover:underline"
              >
                {r.acao.rotulo}
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Saldo do combinado do mês e até quando ele dura no ritmo atual. */
export function Verba({
  saldoCentavos,
  acabaEm,
  consumidoPorCento,
}: {
  saldoCentavos: number;
  acabaEm: string | null;
  consumidoPorCento: number | null;
}) {
  return (
    <Link
      href="/anuncios/verba"
      className="focus-ring flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-panel px-5 py-4 transition-colors hover:border-accent/40"
    >
      <div>
        <p className="text-apoio text-ink-mute">Verba do mês</p>
        <p className="font-display text-2xl font-semibold tracking-tight tabular-nums text-ink">
          {reais(Math.max(saldoCentavos, 0))}
        </p>
      </div>
      <div className="text-right">
        <p className="text-corpo text-ink">
          {acabaEm
            ? `Dura até ${formataDia(acabaEm.slice(0, 10))}`
            : "Sem projeção ainda"}
        </p>
        {consumidoPorCento !== null ? (
          <p className="text-apoio tabular-nums text-ink-mute">
            {consumidoPorCento}% usado
          </p>
        ) : null}
      </div>
    </Link>
  );
}
