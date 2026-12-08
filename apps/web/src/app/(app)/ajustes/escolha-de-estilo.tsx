"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ESTILOS, Estilo, variaveisDaMiniatura, variaveisDoEstilo } from "@/lib/estilos";
import { updateEstilo } from "./actions";

/**
 * Os três estilos lado a lado, cada um como uma miniatura do painel no tema
 * em uso. Clicar aplica na conta inteira na hora.
 */
export function EscolhaDeEstilo({ atual }: { atual: Estilo }) {
  const router = useRouter();
  const [escolhido, setEscolhido] = useState<Estilo>(atual);
  const [escuro, setEscuro] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();

  useEffect(() => {
    const raiz = document.documentElement;
    const confere = () => setEscuro(raiz.classList.contains("dark"));
    confere();
    const observador = new MutationObserver(confere);
    observador.observe(raiz, { attributes: true, attributeFilter: ["class"] });
    return () => observador.disconnect();
  }, []);

  function escolher(estilo: Estilo) {
    if (estilo === escolhido) return;
    const anterior = escolhido;
    setEscolhido(estilo);
    setErro(null);
    iniciar(async () => {
      const r = await updateEstilo(estilo === "tech" ? "" : estilo);
      if (r.error) {
        setErro(r.error);
        setEscolhido(anterior);
      } else router.refresh();
    });
  }

  return (
    <div>
      <div role="radiogroup" aria-label="Estilo do painel" className="grid gap-3 sm:grid-cols-3">
        {ESTILOS.map((e) => {
          const ativo = e.valor === escolhido;
          return (
            <button
              key={e.valor}
              type="button"
              role="radio"
              aria-checked={ativo}
              disabled={salvando}
              onClick={() => escolher(e.valor)}
              style={variaveisDoEstilo(e.valor, escuro) as React.CSSProperties}
              className={`focus-ring group overflow-hidden rounded-2xl border bg-canvas text-left transition-all duration-200 ease-soft disabled:cursor-wait ${
                ativo ? "border-accent ring-2 ring-accent/30" : "border-line hover:border-ink-mute"
              }`}
            >
              {/* Claro e escuro lado a lado: no tema escuro, "papel creme" aparecia marrom. */}
              <div className="grid grid-cols-2">
                <div style={variaveisDaMiniatura(e.valor, false) as React.CSSProperties} className="bg-canvas">
                  <Miniatura modo="Claro" />
                </div>
                <div style={variaveisDaMiniatura(e.valor, true) as React.CSSProperties} className="bg-canvas">
                  <Miniatura modo="Escuro" />
                </div>
              </div>
              <div className="border-t border-line bg-panel px-3.5 py-3">
                <p className="font-display text-corpo font-semibold text-ink">{e.nome}</p>
                <p className="mt-0.5 text-rotulo text-ink-mute">{e.descricao}</p>
              </div>
            </button>
          );
        })}
      </div>
      {erro ? (
        <p role="alert" className="mt-2 text-rotulo text-danger">
          {erro}
        </p>
      ) : null}
    </div>
  );
}

/** Um Início em miniatura: o número grande, dois valores e um gráfico. */
function Miniatura({ modo }: { modo: string }) {
  return (
    <div className="space-y-2 p-3" aria-hidden>
      <p className="text-[10px] font-medium uppercase tracking-wide text-ink-mute">{modo}</p>
      <p className="font-display text-2xl font-semibold leading-none tracking-tight text-ink">28</p>
      <p className="text-rotulo text-ink-soft">clientes</p>
      <div className="grid grid-cols-2 gap-1.5 pt-1">
        {["R$ 1.108", "37x"].map((v) => (
          <div key={v} className="rounded-lg border border-line bg-panel px-1.5 py-1">
            <p className="font-display text-[10px] font-semibold tabular-nums text-ink">{v}</p>
          </div>
        ))}
      </div>
      <svg viewBox="0 0 120 30" className="h-8 w-full">
        <path
          d="M0 24 L15 18 L30 21 L45 12 L60 15 L75 8 L90 11 L105 5 L120 7"
          fill="none"
          stroke="rgb(var(--accent))"
          strokeWidth={1.8}
        />
        <path
          d="M0 26 L15 23 L30 24 L45 19 L60 21 L75 17 L90 19 L105 15 L120 16"
          fill="none"
          stroke="rgb(var(--ink-mute))"
          strokeWidth={1}
          strokeDasharray="3 3"
        />
      </svg>
    </div>
  );
}
