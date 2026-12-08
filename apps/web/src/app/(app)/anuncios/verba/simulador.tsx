"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { RotuloDaSecao } from "@/components/ui/rotulo-da-secao";
import { formatCentsAsBRL } from "@/lib/currency";
import { reaisParaCentavos, simulaVerba, temBase, type BaseDoSimulador } from "@/lib/simulador-de-verba";

const inteiro = (n: number) => n.toLocaleString("pt-BR");

/**
 * "E se eu investir X?": as taxas reais do período aplicadas a outra verba.
 * Sem base no período, a seção nem aparece.
 */
export function SimuladorDeVerba({ base, rotuloDoPeriodo }: { base: BaseDoSimulador; rotuloDoPeriodo: string }) {
  // Começa no dobro do que foi investido, arredondado para centenas de reais.
  const inicial = Math.max(100, Math.round((base.gastoCentavos * 2) / 10_000) * 100);
  const [texto, setTexto] = useState(inicial.toLocaleString("pt-BR"));
  if (!temBase(base)) return null;

  const verba = reaisParaCentavos(texto);
  const simulacao = verba === null ? null : simulaVerba(base, verba);

  return (
    <section className="rounded-2xl border border-line bg-panel p-6">
      <RotuloDaSecao>Simulador de verba</RotuloDaSecao>
      <div className="mt-4 grid gap-6 md:grid-cols-[16rem_minmax(0,1fr)] md:items-end">
        <div>
          <label htmlFor="simulador-verba" className="mb-1.5 block text-apoio font-medium text-ink-mute">
            Se a verba fosse
          </label>
          <Input
            id="simulador-verba"
            inputMode="decimal"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Ex.: 5.000"
            className="tabular-nums"
          />
        </div>
        <dl className="grid grid-cols-3 gap-4">
          <Resultado rotulo="Conversas" valor={simulacao ? inteiro(simulacao.conversas) : "—"} />
          <Resultado
            rotulo="Clientes"
            valor={simulacao?.vendas !== null && simulacao?.vendas !== undefined ? inteiro(simulacao.vendas) : "—"}
          />
          <Resultado
            rotulo="Em vendas"
            valor={
              simulacao?.receitaCentavos !== null && simulacao?.receitaCentavos !== undefined
                ? formatCentsAsBRL(simulacao.receitaCentavos)
                : "—"
            }
          />
        </dl>
      </div>
      <p className="mt-5 text-apoio text-ink-mute">
        Simulação com os números de {rotuloDoPeriodo}: {formatCentsAsBRL(base.gastoCentavos)} investidos,{" "}
        {inteiro(base.conversas)} {base.conversas === 1 ? "conversa" : "conversas"}
        {base.vendas > 0 ? ` e ${inteiro(base.vendas)} ${base.vendas === 1 ? "cliente" : "clientes"}` : ""}. Não é
        promessa de resultado: mais verba costuma encarecer cada conversa.
      </p>
    </section>
  );
}

function Resultado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-apoio text-ink-mute">{rotulo}</dt>
      <dd className="mt-1 truncate font-display text-2xl font-semibold tabular-nums tracking-tight text-ink">
        {valor}
      </dd>
    </div>
  );
}
