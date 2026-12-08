"use client";

import { useState } from "react";
import { RotuloDaSecao } from "@/components/ui/rotulo-da-secao";
import type { MesDoCard } from "@/lib/card-do-mes";

/**
 * A imagem do mês, pronta para postar ou mandar ao sócio. A pré-visualização
 * é a mesma imagem que vai para o download.
 */
export function CardDoMes({ anterior, corrente }: { anterior: MesDoCard; corrente: MesDoCard }) {
  const [escolhido, setEscolhido] = useState<"anterior" | "corrente">("anterior");
  const mes = escolhido === "anterior" ? anterior : corrente;
  const endereco = `/api/card-do-mes?mes=${mes.chave}`;
  const opcoes = [
    ["anterior", anterior.titulo],
    ["corrente", `${corrente.titulo.split(" de ")[0]} até hoje`],
  ] as const;

  return (
    <div className="grid gap-6 rounded-2xl border border-line bg-panel p-6 md:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="flex min-w-0 flex-col gap-3">
        <RotuloDaSecao>Card do mês</RotuloDaSecao>
        <p className="text-corpo text-ink">
          Os resultados do mês numa imagem com a sua marca, pronta para postar ou enviar.
        </p>
        <div role="radiogroup" aria-label="Mês do card" className="mt-1 flex flex-wrap gap-2">
          {opcoes.map(([valor, rotulo]) => (
            <button
              key={valor}
              type="button"
              role="radio"
              aria-checked={escolhido === valor}
              onClick={() => setEscolhido(valor)}
              className={
                escolhido === valor
                  ? "focus-ring rounded-full border border-ink bg-ink px-3.5 py-1.5 text-apoio font-medium text-canvas"
                  : "focus-ring rounded-full border border-line px-3.5 py-1.5 text-apoio text-ink-soft hover:border-ink-mute hover:text-ink"
              }
            >
              {rotulo}
            </button>
          ))}
        </div>
        <a
          href={endereco}
          download={`resultados-${mes.chave}.png`}
          className="focus-ring mt-2 inline-flex w-fit items-center rounded-full bg-accent px-4 py-2 text-apoio font-medium text-white hover:opacity-90"
        >
          Baixar imagem
        </a>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- imagem gerada na hora, sem otimização */}
      <img
        key={endereco}
        src={endereco}
        alt={`Card com os resultados de ${mes.rotulo}`}
        width={1080}
        height={1350}
        className="aspect-[4/5] w-full max-w-[15rem] rounded-xl border border-line bg-black object-cover"
      />
    </div>
  );
}
