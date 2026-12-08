import { ReactNode } from "react";
import { RotuloDaSecao } from "@/components/ui/rotulo-da-secao";

/**
 * As duas larguras do painel, sempre alinhadas à esquerda, junto do menu.
 *
 * Leitura: telas de texto e frase (Início, Ajustes, relatório).
 * Trabalho: tabelas, Kanban e listas.
 *
 * Antes cada tela tinha a sua (3xl, 4xl, 5xl, 6xl, 100rem) e algumas ficavam
 * centralizadas, então o conteúdo pulava de lugar ao trocar de área.
 */
export const LARGURA_DE_LEITURA = "w-full max-w-4xl";
export const LARGURA_DE_TRABALHO = "w-full max-w-7xl";

/**
 * O topo de todas as áreas: título à esquerda, período e ações à direita, a
 * frase grande logo abaixo. A linha pequena acima do título diz o período ou o
 * cliente, quando há.
 */
export function CabecalhoDaArea({
  titulo,
  sobre,
  acoes,
  frase,
  className = "mb-6",
}: {
  titulo: ReactNode;
  /** Linha pequena acima do título: o período por extenso ou o cliente. */
  sobre?: ReactNode;
  /** Período e botões, à direita. */
  acoes?: ReactNode;
  /** A frase grande, logo abaixo. */
  frase?: ReactNode;
  className?: string;
}) {
  return (
    <header className={className}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {sobre ? <RotuloDaSecao className="mb-2.5">{sobre}</RotuloDaSecao> : null}
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">{titulo}</h1>
        </div>
        {acoes ? <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{acoes}</div> : null}
      </div>
      {frase ? <div className="mt-4">{frase}</div> : null}
    </header>
  );
}
