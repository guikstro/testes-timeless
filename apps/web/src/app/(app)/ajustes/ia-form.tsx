"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import type { SituacaoDaIa } from "@/lib/ia";
import { EstadoDaIa, salvarIa } from "./ia-actions";

const inicial: EstadoDaIa = {};

function hora(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(iso));
}

/** A situação da IA desta conta e o que se pode mudar nela. */
export function IaForm({
  situacao,
  podeEditar,
  daTimeless = false,
}: {
  situacao: SituacaoDaIa;
  podeEditar: boolean;
  /** A equipe Timeless vê cota, chave e limite; o cliente, só se a IA está ligada. */
  daTimeless?: boolean;
}) {
  const [estado, acao, salvando] = useActionState(salvarIa, inicial);
  const [ligada, setLigada] = useState(situacao.ligada);

  const usoDeHoje = `${situacao.usadosHoje} de ${situacao.limiteDoCliente} pedidos usados hoje. A cota volta às ${hora(situacao.renovaEm)}.`;

  return (
    <div className="space-y-4">
      {daTimeless ? (
        <p className="text-apoio text-ink-soft">
          {!situacao.configurada
            ? "A chave do Gemini ainda não foi colocada no servidor. Até lá, o painel funciona sem a IA."
            : situacao.pausadaAte
              ? `A IA atingiu o limite gratuito do Google e volta às ${hora(situacao.pausadaAte)}. As telas seguem com as regras de sempre.`
              : usoDeHoje}
        </p>
      ) : !situacao.configurada || situacao.pausadaAte ? (
        <p className="text-apoio text-ink-soft">
          A IA está indisponível no momento. As telas seguem com os números e os avisos de sempre.
        </p>
      ) : null}

      {podeEditar ? (
        <form action={acao} className="space-y-4">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              name="ligada"
              checked={ligada}
              onChange={(evento) => setLigada(evento.target.checked)}
              className="focus-ring mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-line accent-[rgb(var(--accent))]"
            />
            <span>
              <span className="block text-corpo font-medium text-ink">Usar a IA nesta conta</span>
              <span className="mt-0.5 block text-apoio text-ink-mute">
                {ligada
                  ? "Chat do painel, análise do relatório e leitura do Início. A IA recebe só números agregados."
                  : "Desligada. As telas mostram os números e os avisos de regra, sem texto da IA."}
              </span>
            </span>
          </label>

          {daTimeless ? (
          <label className="block max-w-xs">
            <span className="block text-corpo font-medium text-ink">Pedidos por dia</span>
            <input
              type="number"
              name="limiteDiario"
              min={0}
              max={10000}
              inputMode="numeric"
              defaultValue={situacao.limitePersonalizado ? situacao.limiteDoCliente : ""}
              placeholder={`Padrão: ${situacao.limitePadrao}`}
              className="focus-ring mt-1.5 h-9 w-full rounded-lg border border-line bg-panel px-3 text-corpo tabular-nums text-ink"
            />
            <span className="mt-1 block text-rotulo text-ink-mute">
              A cota grátis do Google é dividida entre todos os clientes. Vazio usa o padrão.
            </span>
          </label>
          ) : null}

          <div className="flex items-center gap-3">
            <Button type="submit" size="sm" variant="secondary" loading={salvando}>
              Salvar
            </Button>
            {estado.erro ? (
              <span role="alert" className="text-apoio text-danger">
                {estado.erro}
              </span>
            ) : estado.salvoEm ? (
              <span role="status" className="text-apoio text-ink-mute">
                Salvo.
              </span>
            ) : null}
          </div>
        </form>
      ) : null}
    </div>
  );
}
