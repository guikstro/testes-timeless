"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type {
  CartaoComLinha,
  FatiaDeOrigem,
  LinhaDoFunil,
} from "@/lib/inicio/inicio-novo";

/**
 * Os gráficos do Início (Fase 7A), em SVG próprio e sem biblioteca: os
 * cartões com a linha do período, os contatos por dia contra o período
 * anterior, a rosca de origem, o funil em barras, o medidor de atendimento
 * e os links. As cores vêm dos papéis do tema, então valem no claro e no
 * escuro, e o destaque é a cor da marca do cliente.
 */

const ACCENT = "rgb(var(--accent))";
const TOM_DA_VARIACAO = {
  sobe: "text-success",
  desce: "text-danger",
  neutro: "text-ink-mute",
} as const;

function Painel({
  titulo,
  legenda,
  children,
  className = "",
}: {
  titulo: string;
  legenda?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`relative rounded-[22px] border border-line bg-panel px-5 py-5 sm:px-[22px] ${className}`}
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold text-ink">{titulo}</h3>
        {legenda}
      </div>
      {children}
    </div>
  );
}

export function Legenda({ anterior }: { anterior: string }) {
  return (
    <span className="flex flex-wrap gap-4 text-[12.5px] text-ink-mute">
      <span className="inline-flex items-center gap-1.5">
        <i
          aria-hidden
          className="inline-block h-[3px] w-3.5 rounded-sm bg-accent"
        />
        Este período
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i
          aria-hidden
          className="inline-block h-[3px] w-3.5 rounded-sm"
          style={{
            background:
              "repeating-linear-gradient(90deg, rgb(var(--ink-mute)) 0 4px, transparent 4px 7px)",
          }}
        />
        {anterior}
      </span>
    </span>
  );
}

// ---------------------------------------------------------------------------

export function CartoesComLinha({ cartoes }: { cartoes: CartaoComLinha[] }) {
  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {cartoes.map((c) => (
        <CartaoComArea key={c.nome} cartao={c} />
      ))}
    </div>
  );
}

function CartaoComArea({ cartao }: { cartao: CartaoComLinha }) {
  const id = useId().replace(/:/g, "");
  const serie =
    cartao.serie.length > 1
      ? cartao.serie
      : [cartao.serie[0] ?? 0, cartao.serie[0] ?? 0];
  const max = Math.max(1, ...serie);
  const pontos = serie.map((v, i) => [
    (i / (serie.length - 1)) * 300,
    58 - (v / max) * 48,
  ]);
  const linha = pontos
    .map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
    .join(" ");
  return (
    <div className="overflow-hidden rounded-[20px] border border-line bg-panel px-[18px] pt-[18px]">
      <div className="text-[13.5px] text-ink-mute">{cartao.nome}</div>
      <div className="mt-1 flex items-baseline gap-2.5 font-display text-[32px] font-semibold tabular-nums tracking-[-0.025em] text-ink">
        {cartao.valor}
        <span
          className={`font-sans text-[12.5px] font-semibold ${TOM_DA_VARIACAO[cartao.tom]}`}
        >
          {cartao.variacao}
        </span>
      </div>
      <svg
        viewBox="0 0 300 62"
        preserveAspectRatio="none"
        className="-mx-[18px] mt-2.5 block h-[62px] w-[calc(100%+36px)]"
        aria-hidden
      >
        <defs>
          <linearGradient id={`k${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" style={{ stopColor: ACCENT, stopOpacity: 0.35 }} />
            <stop offset="1" style={{ stopColor: ACCENT, stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        <path d={`${linha} L300 62 L0 62 Z`} fill={`url(#k${id})`} />
        <path
          d={linha}
          fill="none"
          className="stroke-accent"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------

const W = 800;
const H = 280;
const E = 34;
const B = 30;
const T = 14;

export function ContatosPorDia({
  dias,
  atual,
  anterior,
  rotuloDoAnterior,
}: {
  /** "dd/mm" de cada ponto. */
  dias: string[];
  atual: number[];
  anterior: number[] | null;
  rotuloDoAnterior: string;
}) {
  const id = useId().replace(/:/g, "");
  const painel = useRef<HTMLDivElement>(null);
  const grafico = useRef<SVGSVGElement>(null);
  const linhaAtual = useRef<SVGPathElement>(null);
  const [foco, setFoco] = useState<number | null>(null);
  const n = atual.length;
  const ultimo = Math.max(1, n - 1);
  const maxY = Math.max(4, ...atual, ...(anterior ?? []));
  const passo = Math.max(1, Math.ceil(maxY / 5));
  const x = (i: number) =>
    n === 1 ? (E + W - 8) / 2 : E + (i / ultimo) * (W - E - 8);
  const y = (v: number) => T + (1 - v / maxY) * (H - T - B);

  const suave = (s: number[]) =>
    s
      .map((v, i) => {
        if (!i) return `M${x(0)} ${y(v)}`;
        const p0 = s[i - 2] ?? s[i - 1];
        const p1 = s[i - 1];
        const p3 = s[i + 1] ?? v;
        const c1x = x(i - 1) + (x(i) - x(Math.max(0, i - 2))) / 6;
        const c1y = y(p1) + (y(v) - y(p0)) / 6;
        const c2x = x(i) - (x(Math.min(ultimo, i + 1)) - x(i - 1)) / 6;
        const c2y = y(v) - (y(p3) - y(p1)) / 6;
        return `C${c1x.toFixed(1)} ${Math.min(c1y, y(0)).toFixed(1)} ${c2x.toFixed(1)} ${Math.min(c2y, y(0)).toFixed(1)} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
      })
      .join(" ");
  const caminho = useMemo(() => suave(atual), [atual]); // eslint-disable-line react-hooks/exhaustive-deps

  // A linha se desenha ao aparecer.
  useEffect(() => {
    const la = linhaAtual.current;
    if (!la || typeof la.getTotalLength !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const comp = la.getTotalLength();
    la.style.transition = "none";
    la.style.strokeDasharray = `${comp}`;
    la.style.strokeDashoffset = `${comp}`;
    const quadro = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        la.style.transition =
          "stroke-dashoffset 1.6s cubic-bezier(.22,1,.36,1)";
        la.style.strokeDashoffset = "0";
      }),
    );
    return () => cancelAnimationFrame(quadro);
  }, [caminho]);

  const marcas =
    n <= 1
      ? [0]
      : Array.from(
          new Set([
            0,
            Math.round(ultimo / 4),
            Math.round(ultimo / 2),
            Math.round((3 * ultimo) / 4),
            ultimo,
          ]),
        );
  const linhasDaGrade = Array.from(
    { length: Math.floor(maxY / passo) + 1 },
    (_, k) => k * passo,
  );

  const move = (ev: React.MouseEvent<SVGRectElement>) => {
    const r = grafico.current!.getBoundingClientRect();
    const px = ((ev.clientX - r.left) / r.width) * W;
    setFoco(
      n === 1
        ? 0
        : Math.max(
            0,
            Math.min(ultimo, Math.round(((px - E) / (W - E - 8)) * ultimo)),
          ),
    );
  };

  let dica: React.CSSProperties | null = null;
  if (foco !== null && grafico.current && painel.current) {
    const r = grafico.current.getBoundingClientRect();
    const p = painel.current.getBoundingClientRect();
    const left = (x(foco) / W) * r.width + (r.left - p.left);
    dica = {
      left: Math.min(left + 14, p.width - 180),
      top: (y(atual[foco]) / H) * r.height + (r.top - p.top) - 70,
    };
  }

  const total = atual.reduce((s, v) => s + v, 0);
  return (
    <div ref={painel}>
      <Painel
        titulo="Contatos por dia"
        legenda={anterior ? <Legenda anterior={rotuloDoAnterior} /> : null}
      >
        <svg
          ref={grafico}
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="block h-[240px] w-full sm:h-[280px]"
          role="img"
          aria-label={`${total.toLocaleString("pt-BR")} contatos no período, dia a dia`}
        >
          <defs>
            <linearGradient id={`ga${id}`} x1="0" x2="0" y1="0" y2="1">
              <stop
                offset="0"
                style={{ stopColor: ACCENT, stopOpacity: 0.45 }}
              />
              <stop offset="1" style={{ stopColor: ACCENT, stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          {linhasDaGrade.map((v) => (
            <g key={v}>
              <line
                x1={E}
                x2={W}
                y1={y(v)}
                y2={y(v)}
                className="stroke-line"
                strokeDasharray={v ? "3 5" : undefined}
                vectorEffect="non-scaling-stroke"
              />
              <text
                x={E - 10}
                y={y(v) + 4}
                className="fill-ink-mute font-mono"
                fontSize={11}
                textAnchor="end"
              >
                {v}
              </text>
            </g>
          ))}
          {marcas.map((i) => (
            <text
              key={i}
              x={x(i)}
              y={H - 8}
              className="fill-ink-mute font-mono"
              fontSize={11}
              textAnchor="middle"
            >
              {dias[i]}
            </text>
          ))}
          {anterior ? (
            <path
              d={suave(anterior.slice(0, n))}
              fill="none"
              className="stroke-ink-mute"
              strokeWidth={1.5}
              strokeDasharray="4 5"
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
          <path
            d={`${caminho} L${x(ultimo)} ${y(0)} L${x(0)} ${y(0)} Z`}
            fill={`url(#ga${id})`}
          />
          <path
            ref={linhaAtual}
            d={caminho}
            fill="none"
            className="stroke-accent"
            strokeWidth={2.5}
            vectorEffect="non-scaling-stroke"
          />
          {foco !== null ? (
            <>
              <line
                x1={x(foco)}
                x2={x(foco)}
                y1={T}
                y2={H - B}
                className="stroke-ink-soft"
                strokeOpacity={0.35}
                vectorEffect="non-scaling-stroke"
              />
              <circle
                cx={x(foco)}
                cy={y(atual[foco])}
                r={5}
                className="fill-accent stroke-panel"
                strokeWidth={2}
              />
            </>
          ) : null}
          <rect
            x={E}
            y={0}
            width={W - E}
            height={H}
            fill="transparent"
            onMouseMove={move}
            onMouseLeave={() => setFoco(null)}
          />
        </svg>
        {foco !== null && dica ? (
          <div
            className="pointer-events-none absolute min-w-[150px] rounded-xl border border-line bg-canvas px-3 py-2.5 text-[13px] shadow-[0_12px_30px_rgb(0_0_0/0.25)]"
            style={dica}
          >
            <div className="text-ink-mute">{dias[foco]}</div>
            <b className="font-display text-lg text-ink">
              {atual[foco]} {atual[foco] === 1 ? "contato" : "contatos"}
            </b>
            {anterior ? (
              <div className="text-ink-mute">
                {anterior[foco] ?? 0} no período anterior
              </div>
            ) : null}
          </div>
        ) : null}
      </Painel>
    </div>
  );
}

// ---------------------------------------------------------------------------

const CORES_DA_ROSCA = [
  "rgb(var(--accent))",
  "rgb(var(--accent) / 0.5)",
  "rgb(var(--ink-mute))",
  "rgb(var(--line))",
];

export function RoscaDeOrigem({ fatias }: { fatias: FatiaDeOrigem[] }) {
  const soma = fatias.reduce((s, f) => s + f.valor, 0);
  const circ = 2 * Math.PI * 44;
  let acumulado = 0;
  return (
    <Painel titulo="De onde vieram">
      {soma === 0 ? (
        <p className="py-10 text-center text-apoio text-ink-mute">
          Nenhum contato no período.
        </p>
      ) : (
        <div className="mt-2.5 grid grid-cols-[120px_minmax(0,1fr)] items-center gap-[18px] sm:grid-cols-[150px_minmax(0,1fr)]">
          <svg
            viewBox="0 0 120 120"
            role="img"
            aria-label={`${soma} contatos por origem`}
          >
            <circle
              cx={60}
              cy={60}
              r={44}
              fill="none"
              className="stroke-line"
              strokeWidth={14}
            />
            {fatias.map((f, i) => {
              const parte = (f.valor / soma) * circ;
              const traco = Math.max(parte - (fatias.length > 1 ? 3 : 0), 0);
              const el = (
                <circle
                  key={f.nome}
                  cx={60}
                  cy={60}
                  r={44}
                  fill="none"
                  stroke={CORES_DA_ROSCA[i % CORES_DA_ROSCA.length]}
                  strokeWidth={14}
                  strokeDasharray={`${traco} ${circ}`}
                  strokeDashoffset={-acumulado}
                  transform="rotate(-90 60 60)"
                  strokeLinecap={fatias.length > 1 ? "round" : "butt"}
                >
                  <animate
                    attributeName="stroke-dasharray"
                    from={`0 ${circ}`}
                    to={`${traco} ${circ}`}
                    dur="1s"
                    begin={`${0.15 * i}s`}
                    fill="freeze"
                  />
                </circle>
              );
              acumulado += parte;
              return el;
            })}
            <text
              x={60}
              y={58}
              textAnchor="middle"
              className="fill-ink font-display"
              fontSize={24}
              fontWeight={600}
            >
              {soma}
            </text>
            <text
              x={60}
              y={76}
              textAnchor="middle"
              className="fill-ink-mute"
              fontSize={10}
            >
              contatos
            </text>
          </svg>
          <ul className="min-w-0 divide-y divide-line">
            {fatias.map((f, i) => (
              <li
                key={f.nome}
                className="flex justify-between gap-3 py-[7px] text-sm"
              >
                <span className="inline-flex min-w-0 items-center gap-2 text-ink-soft">
                  <i
                    aria-hidden
                    className="h-2 w-2 shrink-0 rounded-[3px]"
                    style={{
                      background: CORES_DA_ROSCA[i % CORES_DA_ROSCA.length],
                    }}
                  />
                  <span className="truncate" title={f.nome}>
                    {f.nome}
                  </span>
                </span>
                <b className="whitespace-nowrap tabular-nums text-ink">
                  {f.valor} · {Math.round((f.valor / soma) * 100)}%
                </b>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Painel>
  );
}

// ---------------------------------------------------------------------------

export function FunilEmBarras({ linhas }: { linhas: LinhaDoFunil[] }) {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAberto(true), 200);
    return () => clearTimeout(t);
  }, []);
  return (
    <Painel titulo="Do clique ao cliente">
      {linhas.map((l) => (
        <div key={l.nome} className="mt-3.5">
          <div className="mb-1.5 flex justify-between text-sm text-ink-soft">
            <span>{l.nome}</span>
            <b className="font-display text-[17px] tabular-nums text-ink">
              {l.valor.toLocaleString("pt-BR")}
            </b>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-line">
            <i
              className="block h-full rounded-full transition-[width] duration-[1100ms] ease-[cubic-bezier(.22,1,.36,1)]"
              style={{
                width: aberto ? `${Math.max(l.largura, 1.5)}%` : "0%",
                background:
                  "linear-gradient(90deg, rgb(var(--accent)), rgb(var(--accent) / 0.6))",
              }}
            />
          </div>
          {l.queda !== null ? (
            <div
              className={`ml-0.5 mt-1.5 text-xs ${l.queda >= 70 ? "text-danger" : "text-ink-mute"}`}
            >
              {l.queda}% ficaram pelo caminho
            </div>
          ) : null}
        </div>
      ))}
    </Painel>
  );
}

// ---------------------------------------------------------------------------

export function MedidorDeAtendimento({
  respondidos,
  semResposta,
  tempo,
  aguardando,
}: {
  respondidos: number;
  semResposta: number;
  /** A mediana da primeira resposta, já escrita ("6 min"). */
  tempo: string;
  aguardando: number;
}) {
  const total = respondidos + semResposta;
  const pct = total > 0 ? respondidos / total : 0;
  const rr = 48;
  const cc = 2 * Math.PI * rr;
  return (
    <Painel titulo="Atendimento">
      <div className="mt-2.5 flex items-center gap-[18px]">
        <svg
          viewBox="0 0 120 120"
          className="h-[120px] w-[120px] shrink-0 sm:h-[130px] sm:w-[130px]"
          role="img"
          aria-label={`${Math.round(pct * 100)}% respondidos`}
        >
          <circle
            cx={60}
            cy={60}
            r={rr}
            fill="none"
            className="stroke-line"
            strokeWidth={11}
          />
          <circle
            cx={60}
            cy={60}
            r={rr}
            fill="none"
            className="stroke-accent"
            strokeWidth={11}
            strokeLinecap="round"
            transform="rotate(-90 60 60)"
            strokeDasharray={cc}
            strokeDashoffset={cc * (1 - pct)}
          >
            <animate
              attributeName="stroke-dashoffset"
              from={cc}
              to={cc * (1 - pct)}
              dur="1.2s"
              fill="freeze"
              calcMode="spline"
              keySplines=".22 1 .36 1"
            />
          </circle>
          <text
            x={60}
            y={64}
            textAnchor="middle"
            className="fill-ink font-display"
            fontSize={26}
            fontWeight={600}
          >
            {total > 0 ? `${Math.round(pct * 100)}%` : "—"}
          </text>
          <text
            x={60}
            y={80}
            textAnchor="middle"
            className="fill-ink-mute"
            fontSize={10}
          >
            respondidos
          </text>
        </svg>
        <div className="text-[13.5px] text-ink-mute">
          <div className="mt-2">
            <b className="mr-1.5 font-display text-xl tabular-nums text-ink">
              {respondidos}
            </b>
            respondidos
          </div>
          <div className="mt-2">
            <b className="mr-1.5 font-display text-xl tabular-nums text-ink">
              {aguardando}
            </b>
            esperando você
          </div>
          <div className="mt-2">
            <b className="mr-1.5 font-display text-xl tabular-nums text-ink">
              {tempo}
            </b>
            para responder
          </div>
        </div>
      </div>
    </Painel>
  );
}

// ---------------------------------------------------------------------------

export function LinksRastreaveis({
  links,
  todos,
}: {
  links: { id: string; nome: string; cliques: number; conversas: number }[];
  todos: string;
}) {
  const maior = Math.max(
    1,
    ...links.map((l) => Math.max(l.cliques, l.conversas)),
  );
  return (
    <Painel
      titulo="Links rastreáveis"
      legenda={
        <a
          href={todos}
          className="focus-ring rounded text-[12.5px] font-medium text-accent hover:underline"
        >
          Ver todos
        </a>
      }
    >
      {links.length === 0 ? (
        <p className="py-10 text-center text-apoio text-ink-mute">
          Nenhum clique nos links no período.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {links.map((l) => (
            <li key={l.id} className="py-[9px] text-sm">
              <div className="flex justify-between gap-2.5">
                <span className="truncate text-ink">{l.nome}</span>
                <span className="whitespace-nowrap text-[13px] text-ink-mute">
                  {l.cliques} {l.cliques === 1 ? "clique" : "cliques"} ·{" "}
                  {l.conversas} {l.conversas === 1 ? "contato" : "contatos"}
                </span>
              </div>
              <div className="mt-[7px] flex h-1.5 gap-[3px]" aria-hidden>
                <i
                  className="rounded-full"
                  style={{
                    width: `${(l.cliques / maior) * 100}%`,
                    background: "rgb(var(--accent) / 0.35)",
                  }}
                />
                {l.conversas > 0 ? (
                  <i
                    className="rounded-full bg-accent"
                    style={{ width: `${(l.conversas / maior) * 100}%` }}
                  />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Painel>
  );
}
