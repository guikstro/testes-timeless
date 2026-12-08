"use client";

import { useMemo } from "react";
import { desenhaSky, type AparenciaDaSky } from "@/lib/sky/desenho";
import { useSky } from "./sky-provider";

/**
 * A Sky, a IA do painel: nuvem em pixel que flutua, pisca e, falando, mexe a
 * boca (Fase 7B). Sem `aparencia`, usa a da conta. O SVG é montado só com
 * números e cores conferidas em `lib/sky/desenho.ts`.
 */
export function Sky({
  aparencia,
  tamanho = 36,
  falando = false,
  className = "",
}: {
  aparencia?: AparenciaDaSky;
  tamanho?: number;
  falando?: boolean;
  className?: string;
}) {
  const { personalizacao, corDaMarca } = useSky();
  const a = aparencia ?? personalizacao;
  const svg = useMemo(
    () =>
      desenhaSky(
        {
          cor: a.cor,
          olhos: a.olhos,
          acessorio: a.acessorio,
          bochechas: a.bochechas,
        },
        corDaMarca,
      ),
    [a.cor, a.olhos, a.acessorio, a.bochechas, corDaMarca],
  );
  return (
    <span
      aria-hidden
      className={`sky-mascote${falando ? " falando" : ""} ${className}`}
      style={{ width: tamanho, height: tamanho }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
