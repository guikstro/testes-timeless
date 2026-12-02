"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MotivoDaIa, textoDoMotivo } from "@/lib/ia";

interface Bloco {
  titulo: string;
  observacao: string;
  interpretacao: string;
  impacto: string;
  decisao: string;
}

interface Analise {
  blocos: Bloco[];
  geradaEm: string | null;
  motivo: MotivoDaIa | null;
}

const ETAPAS: { chave: keyof Omit<Bloco, "titulo">; rotulo: string }[] = [
  { chave: "observacao", rotulo: "Observação" },
  { chave: "interpretacao", rotulo: "Interpretação" },
  { chave: "impacto", rotulo: "Impacto" },
  { chave: "decisao", rotulo: "Decisão" },
];

/** O texto da análise, para colar num e-mail ou mensagem. */
export function analiseComoTexto(blocos: Bloco[]): string {
  return blocos
    .map((b) => [b.titulo, ...ETAPAS.map((e) => `${e.rotulo}: ${b[e.chave]}`)].join("\n"))
    .join("\n\n");
}

/**
 * A análise escrita pela IA dentro do painel, com os mesmos dados que a tela
 * mostra. A API guarda o resultado: abrir de novo com os mesmos números não
 * gasta outro pedido da cota grátis.
 */
export function AnaliseComIa({ dados }: { dados: string }) {
  const [estado, setEstado] = useState<"parado" | "escrevendo">("parado");
  const [analise, setAnalise] = useState<Analise | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  async function escreve(refazer = false) {
    setEstado("escrevendo");
    setErro(null);
    try {
      const resposta = await fetch("/api/ia/analise-do-relatorio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dados, refazer }),
      });
      if (!resposta.ok) {
        setErro(resposta.status === 429 ? "Muitos pedidos seguidos. Espere um minuto." : "Não foi possível escrever a análise.");
        return;
      }
      const lida = (await resposta.json()) as Analise;
      if (lida.motivo) setErro(textoDoMotivo(lida.motivo));
      else setAnalise(lida);
    } catch {
      setErro("Sem conexão com o servidor.");
    } finally {
      setEstado("parado");
    }
  }

  async function copia() {
    if (!analise) return;
    await navigator.clipboard.writeText(analiseComoTexto(analise.blocos));
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  return (
    <section className="surface mb-5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl">
          <h2 className="text-corpo font-semibold text-ink">Análise escrita pela IA</h2>
          <p className="mt-0.5 text-apoio text-ink-mute">
            Observação, interpretação, impacto e decisão, só com os números deste período.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {analise ? (
            <>
              <Button size="sm" variant="secondary" onClick={() => void copia()}>
                {copiado ? "Copiado" : "Copiar texto"}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => void escreve(true)} disabled={estado === "escrevendo"}>
                Escrever de novo
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={() => void escreve()} disabled={estado === "escrevendo"}>
              {estado === "escrevendo" ? "Escrevendo..." : "Escrever análise"}
            </Button>
          )}
        </div>
      </div>

      {erro ? (
        <p role="status" className="mt-3 text-apoio text-ink-mute">
          {erro}
        </p>
      ) : null}

      {analise ? (
        <div className="mt-4 space-y-5">
          {analise.blocos.map((bloco, i) => (
            <article key={i} className="border-t border-line pt-4 first:border-t-0 first:pt-0">
              <h3 className="font-display text-lg font-semibold tracking-tight text-ink">{bloco.titulo}</h3>
              <dl className="mt-2 grid gap-x-5 gap-y-1.5 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
                {ETAPAS.map((etapa) => (
                  <div key={etapa.chave} className="contents">
                    <dt className="text-apoio font-medium text-ink-mute">{etapa.rotulo}</dt>
                    <dd className="text-corpo leading-relaxed text-ink-soft">{bloco[etapa.chave]}</dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
          <p className="text-rotulo text-ink-mute">Texto da IA: confira os números com o relatório antes de enviar ao cliente.</p>
        </div>
      ) : null}
    </section>
  );
}
