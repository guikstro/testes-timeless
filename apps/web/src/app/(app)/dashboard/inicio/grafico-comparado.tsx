"use client";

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

function linha(valores: number[], maximo: number): string {
  if (valores.length === 0) return "";
  const passo = valores.length > 1 ? (L - 2 * M) / (valores.length - 1) : 0;
  return valores
    .map((v, i) => `${i === 0 ? "M" : "L"}${(M + i * passo).toFixed(1)},${(A - M - (maximo > 0 ? (v / maximo) * (A - 2 * M) : 0)).toFixed(1)}`)
    .join(" ");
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
  if (atual.length < 2) return null;

  const a = atual.map((d) => d.leads);
  const b = anterior?.map((d) => d.leads) ?? [];
  const maximo = Math.max(1, ...a, ...b);
  const caminho = linha(a, maximo);
  const area = `${caminho} L${L - M},${A - M} L${M},${A - M} Z`;
  const somaA = a.reduce((s, v) => s + v, 0);
  const somaB = b.reduce((s, v) => s + v, 0);
  const v = anterior ? variacao(somaA, somaB, referencia) : null;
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

      <svg viewBox={`0 0 ${L} ${A}`} className="mt-4 h-40 w-full" role="img" aria-label={`Contatos por dia: ${somaA} no período${anterior ? `, ${somaB} no anterior` : ""}`}>
        <motion.path d={area} fill="rgb(var(--accent) / 0.08)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ ...desenho, delay: 0.4 }} />
        {b.length > 1 ? (
          <path d={linha(b, maximo)} fill="none" stroke="rgb(var(--ink-mute))" strokeWidth={1.5} strokeDasharray="4 5" opacity={0.7} />
        ) : null}
        <motion.path
          d={caminho}
          fill="none"
          stroke="rgb(var(--accent))"
          strokeWidth={2.2}
          strokeLinejoin="round"
          strokeLinecap="round"
          initial={{ pathLength: reduzido ? 1 : 0 }}
          animate={{ pathLength: 1 }}
          transition={desenho}
        />
      </svg>
      <div className="mt-1 flex justify-between text-rotulo tabular-nums text-ink-mute">
        <span>{diaCurto(atual[0].date)}</span>
        <span>{diaCurto(atual[atual.length - 1].date)}</span>
      </div>
    </section>
  );
}
