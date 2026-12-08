"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { variacao } from "@/lib/copy/numeros";
import type { DailyPoint } from "../leads-area-chart";

/**
 * Contatos por dia no período, com o período anterior tracejado por baixo:
 * a comparação que o Stripe faz, num gráfico só.
 */
const L = 800;
const A = 180;
const M = 8;

function pontos(valores: number[], maximo: number): [number, number][] {
  const passo = valores.length > 1 ? (L - 2 * M) / (valores.length - 1) : 0;
  return valores.map((v, i) => [M + i * passo, A - M - (maximo > 0 ? (v / maximo) * (A - 2 * M) : 0)]);
}

/**
 * Linha suavizada sem passar do valor real (curva monótona): uma curva comum
 * desenharia contatos negativos entre um dia com zero e outro com muitos.
 */
function linha(valores: number[], maximo: number): string {
  const p = pontos(valores, maximo);
  if (p.length === 0) return "";
  if (p.length < 3) return p.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const n = p.length;
  const d = p.slice(1).map(([x, y], i) => (y - p[i][1]) / (x - p[i][0]));
  const m = p.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  let caminho = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const dx = (p[i + 1][0] - p[i][0]) / 3;
    caminho += ` C${(p[i][0] + dx).toFixed(1)},${(p[i][1] + m[i] * dx).toFixed(1)} ${(p[i + 1][0] - dx).toFixed(1)},${(p[i + 1][1] - m[i + 1] * dx).toFixed(1)} ${p[i + 1][0].toFixed(1)},${p[i + 1][1].toFixed(1)}`;
  }
  return caminho;
}

function diaCurto(iso: string): string {
  const [, mes, dia] = iso.slice(0, 10).split("-");
  return `${dia}/${mes}`;
}

export function GraficoComparado({
  atual,
  anterior,
  referencia,
}: {
  atual: DailyPoint[];
  anterior: DailyPoint[] | null;
  referencia: string;
}) {
  const reduzido = useReducedMotion();
  const [foco, setFoco] = useState<number | null>(null);
  if (atual.length < 2) return null;

  const a = atual.map((d) => d.leads);
  const b = anterior?.map((d) => d.leads) ?? [];
  const maximo = Math.max(1, ...a, ...b);
  const caminho = linha(a, maximo);
  const area = `${caminho} L${L - M},${A - M} L${M},${A - M} Z`;
  const somaA = a.reduce((s, v) => s + v, 0);
  const somaB = b.reduce((s, v) => s + v, 0);
  const v = anterior ? variacao(somaA, somaB, referencia) : null;
  // Valores de referência: zero, a metade e o topo, arredondados para inteiros.
  const referencias = Array.from(new Set([maximo, Math.round(maximo / 2), 0]));
  const yDe = (valor: number) => ((A - M - (valor / maximo) * (A - 2 * M)) / A) * 100;
  const passo = (L - 2 * M) / (a.length - 1);
  const xDe = (i: number) => ((M + i * passo) / L) * 100;
  const aoMover = (evento: React.PointerEvent<HTMLDivElement>) => {
    const caixa = evento.currentTarget.getBoundingClientRect();
    const x = ((evento.clientX - caixa.left) / caixa.width) * L;
    setFoco(Math.min(a.length - 1, Math.max(0, Math.round((x - M) / passo))));
  };
  const desenho = { duration: reduzido ? 0 : 1.2, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <section className="surface p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Contatos por dia</h2>
        <p className="flex items-center gap-4 text-apoio text-ink-mute">
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded bg-accent" aria-hidden />
            Este período: <span className="font-medium tabular-nums text-ink">{somaA}</span>
          </span>
          {anterior ? (
            <span className="flex items-center gap-1.5">
              <span className="w-4 border-t border-dashed border-ink-mute" aria-hidden />
              Anterior: <span className="tabular-nums">{somaB}</span>
            </span>
          ) : null}
        </p>
      </div>
      {v ? (
        <p
          className={`mt-1 text-corpo font-medium tabular-nums ${v.sentido === "sobe" ? "text-success" : v.sentido === "desce" ? "text-danger" : "text-ink-mute"}`}
        >
          {v.texto}
        </p>
      ) : null}

      <div className="mt-4 flex gap-2">
        <div className="relative h-40 w-8 shrink-0 text-right text-rotulo tabular-nums text-ink-mute" aria-hidden>
          {referencias.map((r) => (
            <span key={r} className="absolute right-0 -translate-y-1/2" style={{ top: `${yDe(r)}%` }}>
              {r}
            </span>
          ))}
        </div>
        <div className="relative h-40 min-w-0 flex-1" onPointerMove={aoMover} onPointerLeave={() => setFoco(null)}>
          {referencias.map((r) => (
            <span key={r} className="absolute inset-x-0 border-t border-line/70" style={{ top: `${yDe(r)}%` }} aria-hidden />
          ))}
        <svg viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" role="img" aria-label={`Contatos por dia: ${somaA} no período${anterior ? `, ${somaB} no anterior` : ""}`}>
          <motion.path d={area} fill="rgb(var(--accent) / 0.08)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ ...desenho, delay: 0.4 }} />
          {b.length > 1 ? (
            <path d={linha(b, maximo)} fill="none" stroke="rgb(var(--ink-mute))" strokeWidth={1.5} strokeDasharray="4 5" vectorEffect="non-scaling-stroke" opacity={0.7} />
          ) : null}
          <motion.path
            d={caminho}
            fill="none"
            stroke="rgb(var(--accent))"
            strokeWidth={2.2}
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            strokeLinecap="round"
            initial={{ pathLength: reduzido ? 1 : 0 }}
            animate={{ pathLength: 1 }}
            transition={desenho}
          />
        </svg>
          {foco !== null ? (
            <>
              <span className="pointer-events-none absolute inset-y-0 border-l border-ink-mute/60" style={{ left: `${xDe(foco)}%` }} aria-hidden />
              <span
                className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-panel bg-accent"
                style={{ left: `${xDe(foco)}%`, top: `${yDe(a[foco])}%` }}
                aria-hidden
              />
              <span
                className={`pointer-events-none absolute -top-2 z-10 whitespace-nowrap rounded-lg border border-line bg-panel px-2.5 py-1.5 text-apoio text-ink shadow-subtle ${
                  xDe(foco) > 70 ? "-translate-x-full" : ""
                }`}
                style={{ left: `${xDe(foco)}%` }}
              >
                <span className="font-medium">{diaCurto(atual[foco].date)}</span>: {a[foco]} {a[foco] === 1 ? "contato" : "contatos"}
                {b[foco] !== undefined ? <span className="text-ink-mute"> (antes {b[foco]})</span> : null}
              </span>
            </>
          ) : null}
        </div>
      </div>
      <div className="ml-10 mt-1 flex justify-between text-rotulo tabular-nums text-ink-mute">
        <span>{diaCurto(atual[0].date)}</span>
        <span>{diaCurto(atual[atual.length - 1].date)}</span>
      </div>
    </section>
  );
}
