"use client";

import { useState, useTransition } from "react";
import { InlineConfirm } from "@/components/ui/inline-confirm";
import { mudarStatusDaCampanhaGoogle } from "./controle-do-google-actions";

/**
 * Pausar e ativar uma campanha do Google Ads pela linha da tabela.
 *
 * Pausar pede confirmação em dois toques; ativar não. Mesma regra do controle
 * da Meta: pausar sem querer a campanha que traz os contatos custa mais do que
 * ativar sem querer, que aparece no extrato do dia.
 */
export function BotaoDaCampanhaGoogle({
  externalId,
  nome,
  pausada,
}: {
  externalId: string;
  nome: string;
  pausada: boolean;
}) {
  const [erro, setErro] = useState<string | null>(null);
  const [executando, iniciar] = useTransition();

  if (erro) {
    return (
      <span className="mt-2 flex items-start gap-2">
        <span className="min-w-[18rem] max-w-[24rem] text-apoio leading-snug text-danger">{erro}</span>
        <button
          type="button"
          onClick={() => setErro(null)}
          className="focus-ring shrink-0 rounded-lg px-2 py-0.5 text-apoio text-ink-mute transition-colors hover:text-ink"
        >
          Fechar
        </button>
      </span>
    );
  }

  if (pausada) {
    return (
      <button
        type="button"
        disabled={executando}
        onClick={() =>
          iniciar(async () => {
            const resultado = await mudarStatusDaCampanhaGoogle(externalId, "ativar");
            if (resultado.erro) setErro(resultado.erro);
          })
        }
        className="focus-ring mt-2 rounded-lg px-2.5 py-1 text-apoio font-medium text-accent transition-colors hover:bg-brand-soft disabled:opacity-60"
      >
        {executando ? "Ativando" : "Ativar campanha"}
      </button>
    );
  }

  return (
    <div className="mt-2">
      <InlineConfirm
        tom="warning"
        aoConfirmar={async () => {
          // O erro fica no bloco largo de baixo, e não no espaço estreito do botão.
          const resultado = await mudarStatusDaCampanhaGoogle(externalId, "pausar");
          if (resultado.erro) setErro(resultado.erro);
        }}
        rotuloPendente="Pausando"
        rotuloCancelar="Não"
        aria-label={`Pausar a campanha ${nome} no Google Ads`}
      >
        Pausar campanha
      </InlineConfirm>
    </div>
  );
}
