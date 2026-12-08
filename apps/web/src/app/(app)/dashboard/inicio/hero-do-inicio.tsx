"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { PerguntaDoInicio } from "@/components/assistente/pergunta-do-inicio";
import { RotuloDaSecao } from "@/components/ui/rotulo-da-secao";
import type { Jornada as DadosDaJornada } from "@/lib/inicio/inicio-novo";
import type { FraseDoTopo } from "@/lib/inicio/leitura-simples";
import { Jornada } from "./jornada";

/**
 * O topo do Início (Fase 7A): a frase do período, três números de apoio, a
 * jornada do anúncio ao cliente e a pergunta à Sky. A mesa tem a grade fina,
 * as marcas "+" e a borda pontilhada na cor da marca, como no protótipo.
 */
export function HeroDoInicio({
  frase,
  alertas,
  miniNumeros,
  jornada,
  etiqueta,
  podePerguntar,
}: {
  frase: FraseDoTopo;
  /** Conexões com problema; vazio quando tudo está em dia. */
  alertas: string[];
  miniNumeros: { valor: string; rotulo: string }[];
  jornada: DadosDaJornada;
  /** O canto de cima à direita: "Ao vivo · 08/12" quando o período chega a hoje. */
  etiqueta: { aoVivo: boolean; texto: string };
  podePerguntar: boolean;
}) {
  const mesa = useRef<HTMLElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const hero = mesa.current;
    const cv = tela.current;
    if (!hero || !cv) return;
    const desenha = () => pontilha(hero, cv);
    desenha();
    const observa = new ResizeObserver(desenha);
    observa.observe(hero);
    // A cor da marca e o tema podem mudar sem a mesa mudar de tamanho.
    const tema = new MutationObserver(desenha);
    tema.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style"],
    });
    return () => {
      observa.disconnect();
      tema.disconnect();
    };
  }, []);

  return (
    <section
      ref={mesa}
      className="relative overflow-hidden rounded-[28px] border border-line bg-panel px-5 pb-7 pt-16 sm:px-10"
      style={{
        backgroundImage:
          "radial-gradient(900px 420px at 82% 0%, rgb(var(--accent) / 0.16), transparent 60%), radial-gradient(600px 300px at 0% 100%, rgb(var(--accent) / 0.07), transparent 70%)",
      }}
    >
      {/* A grade fina, a "mesa" da plataforma. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(rgb(var(--line) / 0.6) 1px, transparent 1px), linear-gradient(90deg, rgb(var(--line) / 0.6) 1px, transparent 1px)",
          backgroundSize: "88px 88px",
          backgroundPosition: "-1px -1px",
          maskImage:
            "radial-gradient(ellipse at 60% 35%, #000 35%, transparent 85%)",
          WebkitMaskImage:
            "radial-gradient(ellipse at 60% 35%, #000 35%, transparent 85%)",
        }}
      />
      <canvas
        ref={tela}
        aria-hidden
        className="pointer-events-none absolute inset-0 h-full w-full rounded-[28px]"
        style={{ imageRendering: "pixelated" }}
      />
      <span className="absolute left-5 top-5 z-[3] rounded-lg border border-line bg-canvas/55 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-soft sm:left-7">
        Resumo / 01
      </span>
      <span className="absolute right-5 top-5 z-[3] rounded-lg border border-line bg-canvas/55 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-soft sm:right-7">
        {etiqueta.aoVivo ? (
          <span
            aria-hidden
            className="ao-vivo-ponto sky-movimento mr-2 inline-block h-1.5 w-1.5 rounded-full bg-success align-[1px] shadow-[0_0_8px_rgb(var(--success))]"
          />
        ) : null}
        {etiqueta.texto}
      </span>
      <Mais style={{ left: "calc(50% - 5px)", top: 82 }} />
      <Mais style={{ left: "calc(75% - 5px)", top: 82 }} />
      <Mais style={{ left: "calc(50% - 5px)", top: "calc(100% - 60px)" }} />

      <div className="relative grid items-center gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <div>
          {alertas.map((texto) => (
            <RotuloDaSecao key={texto} as="p" tom="warning" className="mr-4">
              {texto} ·{" "}
              <Link
                href="/ajustes/conexoes"
                className="focus-ring rounded text-accent hover:underline"
              >
                Verificar
              </Link>
            </RotuloDaSecao>
          ))}
          <h1 className="mb-3.5 mt-4 font-display text-[clamp(2.1rem,3.9vw,3.5rem)] font-semibold leading-[0.98] tracking-[-0.035em] text-ink">
            {frase.antes}
            {frase.destaque ? (
              <span className="text-accent">{frase.destaque}</span>
            ) : null}
            {frase.depois}
          </h1>
          {frase.apoio ? (
            <p className="text-lg text-ink-soft">{frase.apoio}</p>
          ) : null}
          <div className="mt-6 flex flex-wrap gap-x-7 gap-y-3">
            {miniNumeros.map((n) => (
              <div key={n.rotulo} className="text-[13px] text-ink-mute">
                <strong className="block font-display text-[26px] font-semibold tabular-nums tracking-tight text-ink">
                  {n.valor}
                </strong>
                {n.rotulo}
              </div>
            ))}
          </div>
        </div>
        <Jornada jornada={jornada} />
      </div>

      {podePerguntar ? (
        <div className="relative">
          <PerguntaDoInicio />
        </div>
      ) : null}
    </section>
  );
}

function Mais({ style }: { style: React.CSSProperties }) {
  return (
    <i
      aria-hidden
      className="pointer-events-none absolute hidden h-[11px] w-[11px] opacity-50 lg:block"
      style={style}
    >
      <i className="absolute left-[5px] top-0 h-[11px] w-px bg-ink-soft" />
      <i className="absolute left-0 top-[5px] h-px w-[11px] bg-ink-soft" />
    </i>
  );
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(
  (v) => (v + 0.5) / 16,
);

/** Borda pontilhada na cor da marca (dither ordenado), mais forte nos cantos de luz. */
function pontilha(hero: HTMLElement, cv: HTMLCanvasElement) {
  const r = hero.getBoundingClientRect();
  const P = 4;
  const W = Math.ceil(r.width / P);
  const H = Math.ceil(r.height / P);
  if (W < 2 || H < 2) return;
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d");
  if (!g) return;
  const cor = getComputedStyle(hero)
    .getPropertyValue("--accent")
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (cor.length < 3 || cor.some((n) => Number.isNaN(n))) return;
  const img = g.createImageData(W, H);
  const BORDA = 5;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (d >= BORDA) continue;
      const luz = Math.max(
        1 - Math.hypot(W - x, y) / (W * 0.45),
        1 - Math.hypot(x, H - y) / (W * 0.35),
        0,
      );
      const forca = (1 - d / BORDA) * luz;
      if (forca > BAYER[(y % 4) * 4 + (x % 4)]) {
        const i = (y * W + x) * 4;
        img.data[i] = cor[0];
        img.data[i + 1] = cor[1];
        img.data[i + 2] = cor[2];
        img.data[i + 3] = Math.round(60 + 140 * forca);
      }
    }
  g.putImageData(img, 0, 0);
}
