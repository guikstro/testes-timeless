"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { InboxChat } from "../../conversas/inbox-chat";
import { LeadSidePanel } from "../../conversas/lead-side-panel";
import { useConversaAberta } from "../../conversas/use-conversa-aberta";

/**
 * A conversa por cima do Kanban: ler, responder e mover de etapa sem perder o
 * quadro de vista. Fecha com Esc, no X ou clicando fora.
 */
export function GavetaDaConversa({
  leadId,
  motivoParaNaoResponder,
  aoFechar,
  aoMudar,
}: {
  leadId: string | null;
  motivoParaNaoResponder: string | null;
  aoFechar: () => void;
  /** Mensagem enviada ou etapa movida: o quadro se atualiza por baixo. */
  aoMudar: () => void;
}) {
  // O portal só existe no navegador; montar depois evita diferença na hidratação.
  const [montada, setMontada] = useState(false);
  useEffect(() => setMontada(true), []);
  const { ficha, carregando, leitura, lendo, avisoDaIa, recarregar } = useConversaAberta(leadId);

  useEffect(() => {
    if (!leadId) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") aoFechar();
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [leadId, aoFechar]);

  if (!leadId || !montada) return null;

  const mudou = () => {
    recarregar();
    aoMudar();
  };

  // No body: um ancestral com transform prenderia o fixed ao quadro, e não à tela.
  return createPortal(
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Conversa do contato">
      <button type="button" aria-label="Fechar a conversa" onClick={aoFechar} className="absolute inset-0 bg-ink/25 backdrop-blur-[2px]" />
      <div className="absolute inset-y-0 right-0 grid w-[min(62rem,100vw)] animate-rise-in grid-cols-1 grid-rows-1 overflow-hidden bg-canvas shadow-lifted lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="relative min-h-0">
          <InboxChat
            ficha={ficha}
            carregando={carregando}
            motivoParaNaoResponder={motivoParaNaoResponder}
            aoEnviar={mudou}
            aoVoltar={aoFechar}
            painelAberto
            aoAlternarPainel={aoFechar}
            aoFechar={aoFechar}
          />
        </div>
        {ficha ? (
          <div className="hidden min-h-0 lg:block">
            <LeadSidePanel ficha={ficha} leitura={leitura} lendo={lendo} avisoDaIa={avisoDaIa} aoMudar={mudou} />
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
