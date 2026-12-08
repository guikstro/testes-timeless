"use client";

import { FormEvent, useState } from "react";

/** O evento que a barra de perguntas do topo escuta para abrir já com a pergunta. */
export const EVENTO_DE_PERGUNTA = "timeless:perguntar";

export function perguntarNaBarra(texto: string) {
  window.dispatchEvent(new CustomEvent<string>(EVENTO_DE_PERGUNTA, { detail: texto }));
}

const SUGESTOES = ["Qual campanha trouxe mais clientes?", "Quem está esperando resposta?", "Como foi a semana?"];

/**
 * A pergunta no centro do Início: escrever o que quer saber, em português, e
 * a resposta abre na mesma conversa da barra do topo (⌘K), com os números do
 * painel. É o atalho para quem não quer procurar a tela certa.
 */
export function PerguntaDoInicio() {
  const [texto, setTexto] = useState("");

  const envia = (e: FormEvent) => {
    e.preventDefault();
    if (texto.trim().length < 2) return;
    perguntarNaBarra(texto.trim());
    setTexto("");
  };

  return (
    <section className="mt-6" aria-label="Pergunte sobre os seus dados">
      <form
        onSubmit={envia}
        className="flex items-center gap-2 rounded-full border border-line bg-panel py-1.5 pl-5 pr-1.5 shadow-subtle transition-colors focus-within:border-accent/50"
      >
        <input
          value={texto}
          maxLength={300}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Pergunte, ex.: quantos clientes vieram do Google este mês?"
          className="min-w-0 flex-1 bg-transparent py-2 text-corpo text-ink outline-none placeholder:text-ink-mute"
          aria-label="Sua pergunta"
        />
        <button
          type="submit"
          disabled={texto.trim().length < 2}
          className="focus-ring grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-canvas transition disabled:opacity-30"
          aria-label="Perguntar"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
      </form>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {SUGESTOES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => perguntarNaBarra(s)}
            className="focus-ring rounded-full border border-line px-3 py-1 text-apoio text-ink-mute transition-colors hover:border-accent/40 hover:text-ink"
          >
            {s}
          </button>
        ))}
      </div>
    </section>
  );
}
