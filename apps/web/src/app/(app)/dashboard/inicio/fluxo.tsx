"use client";

import { motion, useReducedMotion } from "framer-motion";
import { contagem } from "@/lib/plural";

/**
 * O caminho até virar cliente como um rio que afina: cada etapa é uma coluna
 * com a altura do seu número, e a faixa entre duas colunas mostra quem seguiu.
 *
 * Substitui o funil 3D, reprovado em 02/12/2026: é 2D, leve no celular e
 * proporcional aos números reais. Os pontos que correm pela faixa são só
 * enfeite e somem para quem pede menos movimento.
 */
export interface EtapaDoFluxo {
  rotulo: string;
  valor: number;
}

const L = 800;
const A = 200;
const MEIO = A / 2;
const ALTURA_MAX = 168;
const COLUNA = 14;

export function Fluxo({ etapas }: { etapas: EtapaDoFluxo[] }) {
  const reduzido = useReducedMotion();
  const total = etapas[0]?.valor ?? 0;
  const passo = (L - COLUNA) / Math.max(etapas.length - 1, 1);
  const altura = (v: number) => (total > 0 ? Math.max((v / total) * ALTURA_MAX, v > 0 ? 4 : 1) : 1);
  const xs = etapas.map((_, i) => i * passo);

  // A maior perda entre duas etapas vizinhas: é onde dá para ganhar mais.
  let perda: { de: string; quantos: number } | null = null;
  for (let i = 1; i < etapas.length; i++) {
    const quantos = etapas[i - 1].valor - etapas[i].valor;
    if (quantos > 0 && (!perda || quantos > perda.quantos)) perda = { de: etapas[i - 1].rotulo, quantos };
  }

  const faixas = etapas.slice(1).map((etapa, i) => {
    const h0 = altura(etapas[i].valor);
    const h1 = altura(etapa.valor);
    const x0 = xs[i] + COLUNA;
    const x1 = xs[i + 1];
    const c = (x1 - x0) / 2;
    return `M${x0},${MEIO - h0 / 2} C${x0 + c},${MEIO - h0 / 2} ${x1 - c},${MEIO - h1 / 2} ${x1},${MEIO - h1 / 2} L${x1},${MEIO + h1 / 2} C${x1 - c},${MEIO + h1 / 2} ${x0 + c},${MEIO + h0 / 2} ${x0},${MEIO + h0 / 2} Z`;
  });

  // Uns poucos pontos por faixa, proporcionais a quem seguiu.
  const pontos = reduzido
    ? []
    : etapas.slice(1).flatMap((etapa, i) => {
        const n = total > 0 ? Math.min(6, Math.ceil((etapa.valor / total) * 6)) : 0;
        return Array.from({ length: n }, (_, k) => ({ i, k, n, h: altura(etapa.valor) }));
      });

  return (
    <section className="surface p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold tracking-tight text-ink">Caminho até virar cliente</h2>

      <svg viewBox={`0 0 ${L} ${A}`} className="mt-5 h-36 w-full sm:h-44" role="img" aria-label={etapas.map((e) => `${e.valor} ${e.rotulo}`).join(", ")}>
        <defs>
          <linearGradient id="fluxo-cor" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="rgb(var(--accent))" stopOpacity="0.22" />
            <stop offset="1" stopColor="rgb(var(--accent))" stopOpacity="0.5" />
          </linearGradient>
          <clipPath id="fluxo-revela">
            <motion.rect
              x="0"
              y="0"
              height={A}
              initial={{ width: reduzido ? L : 0 }}
              animate={{ width: L }}
              transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            />
          </clipPath>
        </defs>

        <g clipPath="url(#fluxo-revela)">
          {faixas.map((d, i) => (
            <path key={i} d={d} fill="url(#fluxo-cor)" />
          ))}
          {etapas.map((etapa, i) => {
            const h = altura(etapa.valor);
            const ultima = i === etapas.length - 1;
            return (
              <rect
                key={etapa.rotulo}
                x={xs[i]}
                y={MEIO - h / 2}
                width={COLUNA}
                height={h}
                rx={4}
                fill="rgb(var(--accent))"
                opacity={ultima ? 1 : 0.75}
              />
            );
          })}
        </g>

        {pontos.map(({ i, k, n, h }) => {
          const x0 = xs[i] + COLUNA;
          const x1 = xs[i + 1];
          const y = MEIO + ((k + 0.5) / n - 0.5) * Math.max(h - 6, 0);
          return (
            <motion.circle
              key={`${i}-${k}`}
              r={2.2}
              cy={y}
              fill="rgb(var(--accent))"
              initial={{ cx: x0, opacity: 0 }}
              animate={{ cx: [x0, x1], opacity: [0, 0.9, 0] }}
              transition={{ duration: 2.4, repeat: Infinity, delay: 1.1 + (k / n) * 2.4 + i * 0.3, ease: "linear" }}
            />
          );
        })}
      </svg>

      <ol className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
        {etapas.map((etapa, i) => {
          const anterior = i > 0 ? etapas[i - 1].valor : null;
          const ultima = i === etapas.length - 1;
          return (
            <li key={etapa.rotulo}>
              <p className={`font-display text-2xl font-semibold tracking-tight tabular-nums ${ultima ? "text-accent" : "text-ink"}`}>
                {etapa.valor}
              </p>
              <p className="text-apoio text-ink-mute">{etapa.rotulo}</p>
              {anterior !== null ? (
                <p className="mt-0.5 text-rotulo tabular-nums text-ink-mute">
                  {anterior > 0 ? `${Math.round((etapa.valor / anterior) * 100)}% da etapa anterior` : "—"}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>

      {perda ? (
        <p className="mt-4 text-corpo text-ink-soft">
          A maior perda é depois de <span className="font-medium text-ink">“{perda.de}”</span>:{" "}
          {contagem(perda.quantos, "pessoa não seguiu", "pessoas não seguiram")}.
        </p>
      ) : null}
    </section>
  );
}
