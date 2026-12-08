"use client";

import { motion, useReducedMotion } from "framer-motion";

/**
 * De onde as pessoas clicaram: o mapa dos estados em blocos (um quadrado por
 * estado, na posição aproximada do mapa) e o ranking de cidades com a barra
 * de proporção, como o Instagram mostra o público.
 */

/** Coluna e linha de cada estado na grade. */
const GRADE: Record<string, [number, number]> = {
  RR: [2, 0],
  AP: [4, 0],
  AM: [1, 1],
  PA: [3, 1],
  MA: [4, 1],
  CE: [5, 1],
  RN: [6, 1],
  AC: [0, 2],
  RO: [1, 2],
  MT: [2, 2],
  TO: [3, 2],
  PI: [4, 2],
  PE: [5, 2],
  PB: [6, 2],
  MS: [1, 3],
  GO: [2, 3],
  DF: [3, 3],
  BA: [4, 3],
  SE: [5, 3],
  AL: [6, 3],
  PR: [1, 4],
  SP: [2, 4],
  MG: [3, 4],
  ES: [4, 4],
  SC: [1, 5],
  RJ: [3, 5],
  RS: [1, 6],
};

/** A etapa mais avançada que o lugar alcançou no funil. */
export type EtapaDoLugar = "clique" | "conversa" | "qualificado" | "agendamento" | "venda";

/**
 * Uma cor só, a da marca, ficando mais forte a cada etapa: lê-se como
 * "quanto mais escuro, mais longe foi", sem paleta nova para decorar.
 */
export const ETAPAS_DO_MAPA: { etapa: EtapaDoLugar; rotulo: string; forca: number }[] = [
  { etapa: "clique", rotulo: "Só clique", forca: 0.16 },
  { etapa: "conversa", rotulo: "Conversa", forca: 0.36 },
  { etapa: "qualificado", rotulo: "Qualificado", forca: 0.56 },
  { etapa: "agendamento", rotulo: "Agendamento", forca: 0.78 },
  { etapa: "venda", rotulo: "Venda", forca: 1 },
];
const FORCA_DA_ETAPA = new Map(ETAPAS_DO_MAPA.map((e) => [e.etapa, e.forca]));
const ROTULO_DA_ETAPA = new Map(ETAPAS_DO_MAPA.map((e) => [e.etapa, e.rotulo]));

interface Estado {
  uf: string;
  total: number;
  etapa?: EtapaDoLugar;
}

interface Local {
  nome: string;
  total: number;
  cliques?: number;
  conversas?: number;
  contratos?: number;
  etapa?: EtapaDoLugar;
}

const LADO = 40;
const VAO = 4;

function porCento(parte: number, todo: number): string {
  if (todo <= 0) return "0%";
  const p = (parte / todo) * 100;
  return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`;
}

export function MapaDosEstados({ estados }: { estados: Estado[] }) {
  const reduzido = useReducedMotion();
  const totais = new Map(estados.map((e) => [e.uf, e.total]));
  const etapas = new Map(estados.map((e) => [e.uf, e.etapa]));
  const maximo = Math.max(1, ...estados.map((e) => e.total));
  const soma = estados.reduce((s, e) => s + e.total, 0);
  const largura = 7 * (LADO + VAO) - VAO;

  return (
    <svg
      // Folga em volta: o último estado (RS) encostava na borda do cartão.
      viewBox={`-6 -6 ${largura + 12} ${largura + 18}`}
      className="mx-auto mb-2 w-full max-w-[280px]"
      role="img"
      aria-label={`Cliques por estado: ${estados.map((e) => `${e.uf} ${e.total}`).join(", ") || "nenhum"}`}
    >
      {Object.entries(GRADE).map(([uf, [col, lin]], i) => {
        const total = totais.get(uf) ?? 0;
        const etapa = etapas.get(uf);
        // Com a etapa, a cor diz até onde o estado foi no funil. Sem ela (API
        // anterior), a força segue o volume, com raiz quadrada para um estado
        // com muito clique não apagar os outros.
        const forca =
          total <= 0 ? 0 : etapa ? (FORCA_DA_ETAPA.get(etapa) ?? 0.16) : 0.18 + 0.82 * Math.sqrt(total / maximo);
        return (
          <motion.g
            key={uf}
            initial={{ opacity: reduzido ? 1 : 0, scale: reduzido ? 1 : 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35, delay: reduzido ? 0 : i * 0.015, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: `${col * (LADO + VAO) + LADO / 2}px ${lin * (LADO + VAO) + LADO / 2}px` }}
          >
            <title>
              {total > 0
                ? `${uf}: ${total} ${total === 1 ? "clique" : "cliques"} (${porCento(total, soma)})${etapa ? `, chegou a ${ROTULO_DA_ETAPA.get(etapa)?.toLowerCase()}` : ""}`
                : `${uf}: nenhum clique`}
            </title>
            <rect
              x={col * (LADO + VAO)}
              y={lin * (LADO + VAO)}
              width={LADO}
              height={LADO}
              rx={8}
              fill={total > 0 ? `rgb(var(--accent) / ${forca.toFixed(2)})` : "rgb(var(--ink) / 0.05)"}
            />
            <text
              x={col * (LADO + VAO) + LADO / 2}
              y={lin * (LADO + VAO) + LADO / 2 + 4}
              textAnchor="middle"
              fontSize={11}
              fontWeight={600}
              fill={forca > 0.6 ? "rgb(var(--panel))" : total > 0 ? "rgb(var(--ink))" : "rgb(var(--ink-mute))"}
            >
              {uf}
            </text>
          </motion.g>
        );
      })}
    </svg>
  );
}

export function RankingDeCidades({ locais, limite = 8 }: { locais: Local[]; limite?: number }) {
  const reduzido = useReducedMotion();
  const soma = locais.reduce((s, l) => s + l.total, 0);
  const maximo = Math.max(1, ...locais.map((l) => l.total));
  const visiveis = locais.slice(0, limite);
  const resto = locais.slice(limite).reduce((s, l) => s + l.total, 0);

  return (
    <ol className="space-y-3.5">
      {visiveis.map((l, i) => (
        <li key={l.nome}>
          <div className="flex items-baseline justify-between gap-3 text-corpo">
            <span className="inline-flex min-w-0 items-center gap-2">
              {l.etapa ? (
                <span
                  aria-hidden
                  className="h-2 w-2 shrink-0 self-center rounded-full"
                  style={{ background: `rgb(var(--accent) / ${FORCA_DA_ETAPA.get(l.etapa) ?? 0.16})` }}
                />
              ) : null}
              <span className="truncate text-ink">{l.nome}</span>
            </span>
            <span className="shrink-0 tabular-nums text-ink-mute">{porCento(l.total, soma)}</span>
          </div>
          {l.etapa ? (
            <p className="mt-0.5 text-rotulo tabular-nums text-ink-mute">
              {resumoDoLocal(l)}
              <span className="sr-only">. Chegou a {ROTULO_DA_ETAPA.get(l.etapa)?.toLowerCase()}.</span>
            </p>
          ) : null}
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink/5">
            <motion.div
              className="h-full rounded-full bg-accent"
              initial={{ width: reduzido ? `${(l.total / maximo) * 100}%` : 0 }}
              animate={{ width: `${(l.total / maximo) * 100}%` }}
              transition={{ duration: 0.7, delay: reduzido ? 0 : 0.05 * i, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </li>
      ))}
      {resto > 0 ? (
        <li className="flex items-baseline justify-between gap-3 text-apoio text-ink-mute">
          <span>Outras cidades</span>
          <span className="tabular-nums">{porCento(resto, soma)}</span>
        </li>
      ) : null}
    </ol>
  );
}

/** "12 cliques · 3 conversas · 1 venda". */
function resumoDoLocal(l: Local): string {
  const partes = [`${l.cliques ?? l.total} ${(l.cliques ?? l.total) === 1 ? "clique" : "cliques"}`];
  if (l.conversas) partes.push(`${l.conversas} ${l.conversas === 1 ? "conversa" : "conversas"}`);
  if (l.contratos) partes.push(`${l.contratos} ${l.contratos === 1 ? "venda" : "vendas"}`);
  return partes.join(" · ");
}

/** A legenda do mapa: cada etapa com o ponto da cor e quantas pessoas chegaram nela. */
function LegendaDasEtapas({ total }: { total?: Funil }) {
  const contagem: Record<EtapaDoLugar, number | null> = {
    clique: total?.cliques ?? null,
    conversa: total?.conversas ?? null,
    qualificado: total?.qualificados ?? null,
    agendamento: total?.reunioes ?? null,
    venda: total?.contratos ?? null,
  };
  return (
    <ul
      className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-rotulo text-ink-mute"
      aria-label="Até onde cada lugar chegou"
    >
      {ETAPAS_DO_MAPA.map((e) => (
        <li key={e.etapa} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className="h-2 w-2 rounded-full"
            style={{ background: `rgb(var(--accent) / ${e.forca})` }}
          />
          {e.rotulo}
          {contagem[e.etapa] !== null ? <span className="tabular-nums text-ink-soft">{contagem[e.etapa]}</span> : null}
        </li>
      ))}
    </ul>
  );
}

interface Funil {
  cliques: number;
  conversas: number;
  qualificados: number;
  reunioes: number;
  contratos: number;
}

/** "Fortaleza, CE" → CE. Serve quando a API ainda não manda os estados. */
export function estadosDosLocais(locais: { nome: string; total: number }[]): Estado[] {
  const mapa = new Map<string, number>();
  for (const l of locais) {
    const partes = l.nome.split(", ");
    const uf = partes.length === 2 ? partes[1] : null;
    if (uf && GRADE[uf]) mapa.set(uf, (mapa.get(uf) ?? 0) + l.total);
  }
  return [...mapa.entries()].map(([uf, total]) => ({ uf, total })).sort((a, b) => b.total - a.total);
}

/** Mapa e ranking lado a lado; some com tudo quando não há cidade nenhuma. */
export function DeOndeClicaram({
  locais,
  estados,
  semLocal,
  total,
}: {
  locais?: Local[];
  estados?: Estado[];
  semLocal?: number;
  /** O funil inteiro, para a legenda contar cada etapa. */
  total?: Funil;
}) {
  const doMapa = estados ?? (locais ? estadosDosLocais(locais) : []);
  const comEtapa = doMapa.some((e) => e.etapa) || Boolean(locais?.some((l) => l.etapa));
  return (
    <section className="surface p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold tracking-tight text-ink">De onde clicaram</h2>
      {locais && locais.length > 0 ? (
        <>
          <div className="mt-5 grid items-center gap-8 md:grid-cols-[minmax(0,280px)_1fr]">
            {doMapa.length > 0 ? <MapaDosEstados estados={doMapa} /> : null}
            <RankingDeCidades locais={locais} />
          </div>
          {comEtapa ? <LegendaDasEtapas total={total} /> : null}
          {semLocal ? (
            <p className="mt-5 text-apoio text-ink-mute">
              {semLocal} {semLocal === 1 ? "clique" : "cliques"} sem cidade (anteriores à medição ou não identificados).
            </p>
          ) : null}
        </>
      ) : (
        <p className="mt-2 text-corpo text-ink-mute">As cidades aparecem a partir dos próximos cliques.</p>
      )}
    </section>
  );
}
