"use client";

import { useEffect, useRef, useState } from "react";
import type { Jornada as DadosDaJornada } from "@/lib/inicio/inicio-novo";

/**
 * A jornada do Início: do dinheiro posto nos anúncios ao cliente, numa trilha
 * com quatro estações. As partículas de luz andam na proporção dos números
 * (de cada tantos cliques, quantos viram conversa e quantos viram cliente) e
 * o trecho com mais gente ficando pelo caminho ganha o marcador "maior perda".
 */

const LARGURA = 600;
const ALTURA = 330;
const TRILHA =
  "M 40 250 C 140 250, 150 90, 230 110 S 340 250, 420 200 S 520 70, 565 80";
/** As estações nos pontos da trilha, no mesmo sistema do viewBox. */
const ESTACOES = [
  [40, 250],
  [230, 110],
  [420, 200],
  [565, 80],
] as const;

const reais = (centavos: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(centavos / 100);

function Icone({
  chave,
}: {
  chave: DadosDaJornada["estacoes"][number]["chave"];
}) {
  const d = {
    investido: "M3 10v4h4l6 4V6L7 10H3z",
    cliques: "M9 4l9 9-4 1 2 5-2 1-2-5-3 3z",
    conversas: "M4 20l1.3-4A8 8 0 1 1 8 18.7z",
    clientes: "M5 12l4 4 10-10",
  }[chave];
  const cor =
    chave === "conversas"
      ? "text-success"
      : chave === "clientes"
        ? "text-white"
        : "text-ink-soft";
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-6 w-6 ${cor}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      aria-hidden
    >
      <path d={d} />
    </svg>
  );
}

export function Jornada({ jornada }: { jornada: DadosDaJornada }) {
  const caixa = useRef<HTMLDivElement>(null);
  const caminho = useRef<SVGPathElement>(null);
  const [perda, setPerda] = useState<{ x: number; y: number } | null>(null);

  // A trilha das partículas é a mesma do desenho, na escala da caixa.
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const escala = () => {
      const r = el.getBoundingClientRect();
      const sx = r.width / LARGURA;
      const sy = r.height / ALTURA;
      const d = TRILHA.replace(
        /(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g,
        (_, x, y) => `${(+x * sx).toFixed(1)} ${(+y * sy).toFixed(1)}`,
      );
      el.style.setProperty("--trilho", `path("${d}")`);
    };
    escala();
    const observa = new ResizeObserver(escala);
    observa.observe(el);
    return () => observa.disconnect();
  }, []);

  // O marcador fica no meio da trilha entre as duas estações do trecho.
  useEffect(() => {
    const p = caminho.current;
    if (!p || !jornada.perda || typeof p.getTotalLength !== "function") {
      setPerda(null);
      return;
    }
    const total = p.getTotalLength();
    const perto = ([ex, ey]: readonly [number, number]) => {
      let melhor = 0;
      let distancia = Infinity;
      for (let i = 0; i <= 240; i++) {
        const l = (i / 240) * total;
        const ponto = p.getPointAtLength(l);
        const d = Math.hypot(ponto.x - ex, ponto.y - ey);
        if (d < distancia) {
          distancia = d;
          melhor = l;
        }
      }
      return melhor;
    };
    const a = perto(ESTACOES[jornada.perda.de]);
    const b = perto(ESTACOES[jornada.perda.de + 1]);
    const meio = p.getPointAtLength((a + b) / 2);
    setPerda({ x: (meio.x / LARGURA) * 100, y: (meio.y / ALTURA) * 100 });
  }, [jornada.perda]);

  const { total, ateConversa, ateCliente } = jornada.particulas;
  const descricao = `Do anúncio ao cliente: ${jornada.estacoes
    .map(
      (e) =>
        `${e.dinheiro ? reais(e.valor) : e.valor.toLocaleString("pt-BR")} ${e.rotulo}`,
    )
    .join(", ")}`;

  return (
    <div
      ref={caixa}
      className="relative h-[300px] sm:h-[360px]"
      role="img"
      aria-label={descricao}
    >
      <svg
        viewBox={`0 0 ${LARGURA} ${ALTURA}`}
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
        aria-hidden
      >
        <defs>
          <linearGradient id="trilha-da-jornada" x1="0" x2="1">
            <stop
              offset="0"
              style={{ stopColor: "rgb(var(--accent))", stopOpacity: 0.15 }}
            />
            <stop
              offset="1"
              style={{ stopColor: "rgb(var(--accent))", stopOpacity: 0.9 }}
            />
          </linearGradient>
        </defs>
        <path
          ref={caminho}
          d={TRILHA}
          fill="none"
          stroke="url(#trilha-da-jornada)"
          strokeWidth={2}
          strokeDasharray="2 7"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div className="sky-movimento absolute inset-0 z-[1]" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <i
            key={i}
            className={`jornada-particula ${i < ateCliente ? "ate-fim" : i < ateConversa ? "ate-conversa" : "ate-clique"}`}
            style={
              {
                "--atraso": `${-(((i * 7) % total) / total) * 6.4}s`,
                "--dur": `${6.4 + (i % 4) * 0.5}s`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {jornada.estacoes.map((e, i) => {
        const [x, y] = ESTACOES[i];
        const fim = i === ESTACOES.length - 1;
        return (
          <div
            key={e.chave}
            className="absolute z-[2] w-32 -translate-x-1/2 -translate-y-1/2 text-center"
            style={{
              left: `${(x / LARGURA) * 100}%`,
              top: `${(y / ALTURA) * 100}%`,
            }}
          >
            <div
              className={`jornada-bola sky-movimento mx-auto mb-2 grid h-16 w-16 place-items-center rounded-[20px] border shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_14px_30px_rgb(0_0_0/0.25)] ${
                fim
                  ? "border-white/25 bg-[linear-gradient(160deg,rgb(var(--accent)/0.75),rgb(var(--accent)))]"
                  : "border-line bg-[linear-gradient(160deg,rgb(var(--panel-soft)),rgb(var(--panel)))]"
              }`}
              style={{ animationDelay: `${i * 0.9}s` }}
            >
              <Icone chave={e.chave} />
            </div>
            <b className="block font-display text-2xl font-semibold tabular-nums tracking-tight text-ink">
              {e.dinheiro ? reais(e.valor) : e.valor.toLocaleString("pt-BR")}
            </b>
            <span className="text-[12.5px] text-ink-mute">{e.rotulo}</span>
          </div>
        );
      })}

      <div
        aria-hidden
        className="jornada-pulso sky-movimento pointer-events-none absolute h-16 w-16 rounded-[20px] border border-accent opacity-0"
        style={{
          left: `${(ESTACOES[3][0] / LARGURA) * 100}%`,
          top: `${(ESTACOES[3][1] / ALTURA) * 100}%`,
        }}
      />

      {perda && jornada.perda ? (
        // Entre o clique e a conversa o fio desce e o texto vai para a
        // esquerda, onde a trilha deixa espaço; entre a conversa e o cliente
        // ele sobe, para não cobrir o número das estações.
        <div
          className="pointer-events-none absolute z-[3] h-0 w-0"
          style={{ left: `${perda.x}%`, top: `${perda.y}%` }}
        >
          <i className="absolute -left-[5px] -top-[5px] block h-2.5 w-2.5 rounded-full border-[1.5px] border-danger shadow-[0_0_0_4px_rgb(var(--danger)/0.12)]" />
          {jornada.perda.de === 1 ? (
            <>
              <i className="absolute left-0 top-[5px] block h-16 w-px bg-[linear-gradient(180deg,rgb(var(--danger)),transparent)]" />
              <span className="absolute right-[-6px] top-[74px] whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.08em] text-danger">
                −{jornada.perda.quantos.toLocaleString("pt-BR")} aqui · maior
                perda
              </span>
            </>
          ) : (
            <>
              <i className="absolute bottom-[5px] left-0 block h-16 w-px bg-[linear-gradient(0deg,rgb(var(--danger)),transparent)]" />
              <span className="absolute bottom-[74px] left-0 -translate-x-1/2 whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.08em] text-danger">
                −{jornada.perda.quantos.toLocaleString("pt-BR")} aqui · maior
                perda
              </span>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
