"use client";

import { ReactNode } from "react";
import { Tooltip } from "./tooltip";

/**
 * O ⓘ ao lado de um rótulo: a explicação sai da tela e fica a um toque.
 * Só para o que é contexto; o que a pessoa precisa para agir fica escrito.
 */
export function Info({ texto, rotulo = "O que é isto" }: { texto: ReactNode; rotulo?: string }) {
  return (
    <Tooltip conteudo={texto}>
      <button
        type="button"
        aria-label={rotulo}
        className="focus-ring ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full align-middle text-ink-mute transition-colors hover:text-ink"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="h-4 w-4" aria-hidden>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 8h.01" />
        </svg>
      </button>
    </Tooltip>
  );
}
