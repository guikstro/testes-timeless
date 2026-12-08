"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Sky } from "@/components/sky/sky";
import { useSky } from "@/components/sky/sky-provider";
import { pergunteA } from "@/lib/sky/tipos";

/** O evento que a barra de perguntas do topo escuta para abrir já com a pergunta. */
export const EVENTO_DE_PERGUNTA = "timeless:perguntar";

export function perguntarNaBarra(texto: string) {
  window.dispatchEvent(
    new CustomEvent<string>(EVENTO_DE_PERGUNTA, { detail: texto }),
  );
}

const SUGESTOES = [
  "Qual campanha trouxe mais clientes?",
  "Quem está esperando resposta?",
  "Por que ninguém virou cliente?",
  "Como foi a semana?",
];

const EXEMPLOS = [
  "Por que a campanha mais cara não trouxe cliente?",
  "Quem pediu orçamento e ficou sem resposta?",
  "Quanto custou cada conversa este mês?",
];

/** Escreve e apaga as perguntas de exemplo, uma letra por vez, como no protótipo. */
function useDigitacao(frases: string[], ligado: boolean): string {
  const [texto, setTexto] = useState(frases[0] ?? "");
  useEffect(() => {
    if (
      !ligado ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setTexto(frases[0] ?? "");
      return;
    }
    let qi = 0;
    let ci = 0;
    let apagando = false;
    let espera: ReturnType<typeof setTimeout>;
    const passo = () => {
      const frase = frases[qi] ?? "";
      ci += apagando ? -1 : 1;
      setTexto(frase.slice(0, ci));
      if (!apagando && ci >= frase.length) {
        apagando = true;
        espera = setTimeout(passo, 2200);
        return;
      }
      if (apagando && ci <= 0) {
        apagando = false;
        qi = (qi + 1) % frases.length;
      }
      espera = setTimeout(passo, apagando ? 22 : 45);
    };
    setTexto("");
    espera = setTimeout(passo, 400);
    return () => clearTimeout(espera);
  }, [frases, ligado]);
  return texto;
}

/**
 * A pergunta no centro do Início, com a Sky: escrever o que quer saber, em
 * português, e a resposta abre na mesma conversa da barra do topo (⌘K), com
 * os números do painel. Clicar na Sky abre a gaveta "A sua Sky".
 */
export function PerguntaDoInicio() {
  const { personalizacao, avisos, abreGaveta } = useSky();
  const nome = personalizacao.nome || "Sky";
  const [texto, setTexto] = useState("");
  const [focado, setFocado] = useState(false);
  const frases = useMemo(
    () => [`${pergunteA(nome)} sobre seus anúncios e conversas`, ...EXEMPLOS],
    [nome],
  );
  const digitado = useDigitacao(
    frases,
    personalizacao.movimento && !focado && texto === "",
  );

  const envia = (e: FormEvent) => {
    e.preventDefault();
    if (texto.trim().length < 2) return;
    perguntarNaBarra(texto.trim());
    setTexto("");
  };

  return (
    <section className="relative mt-7" aria-label={pergunteA(nome)}>
      <form
        onSubmit={envia}
        className="flex items-center gap-3 rounded-[20px] border border-accent/35 bg-canvas/80 py-2 pl-2 pr-2 shadow-[0_0_0_6px_rgb(var(--accent)/0.07),0_20px_50px_rgb(0_0_0/0.12)] backdrop-blur"
      >
        <button
          type="button"
          onClick={abreGaveta}
          title={`Personalizar a ${nome}`}
          className="focus-ring group flex shrink-0 items-center gap-2 rounded-l-xl border-r border-line py-1 pl-1 pr-3.5 text-ink"
        >
          <Sky tamanho={36} />
          <b className="font-display text-[17px] font-semibold tracking-tight">
            {nome}
          </b>
          <svg
            viewBox="0 0 24 24"
            className="h-3 w-3 text-ink-mute opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden
          >
            <path d="M4 20h4L19 9l-4-4L4 16z" />
          </svg>
        </button>
        <div className="relative min-w-0 flex-1">
          <input
            value={texto}
            maxLength={300}
            onChange={(e) => setTexto(e.target.value)}
            onFocus={() => setFocado(true)}
            onBlur={() => setFocado(false)}
            className="w-full bg-transparent py-2 text-destaque text-ink outline-none"
            aria-label="Sua pergunta"
          />
          {texto === "" ? (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-0 flex items-center truncate text-destaque text-ink-mute"
            >
              {focado ? pergunteA(nome) : digitado}
              {!focado ? <span className="sky-cursor" /> : null}
            </span>
          ) : null}
        </div>
        <button
          type="submit"
          disabled={texto.trim().length < 2}
          className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-ink text-canvas transition disabled:opacity-40"
          aria-label={`Perguntar à ${nome}`}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-[18px] w-[18px]"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.2}
            aria-hidden
          >
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
      </form>

      {avisos.length > 0 ? (
        <button
          type="button"
          onClick={abreGaveta}
          className="focus-ring mt-3 inline-flex items-center gap-2 rounded text-apoio text-ink-soft hover:text-ink"
        >
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-accent" />
          {avisos.length === 1
            ? avisos[0].frase
            : `A ${nome} ganhou ${avisos.length} peças novas.`}
          <span className="font-medium text-accent underline underline-offset-2">
            Ver
          </span>
        </button>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        {SUGESTOES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => perguntarNaBarra(s)}
            className="focus-ring rounded-full border border-line bg-panel/60 px-3 py-1.5 text-apoio text-ink-soft transition-colors hover:border-accent/40 hover:text-ink"
          >
            {s}
          </button>
        ))}
      </div>
    </section>
  );
}
