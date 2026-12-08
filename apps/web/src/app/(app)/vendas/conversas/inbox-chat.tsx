"use client";

import { useNomeDaEtapa } from "@/components/vocabulario-contexto";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ESTAGIO_TOM, FichaDoLead, nomeDoLead } from "@/lib/conversas/tipos";
import { tempoRelativo } from "@/lib/relative-time";
import { Conversation } from "../(funil)/contato/[id]/conversation";
import { ReplyBox } from "../(funil)/contato/[id]/reply-box";
import { formataTelefone } from "@/lib/telefone";
import { Tooltip } from "@/components/ui/tooltip";
import { AvatarDoContato } from "@/components/contato/avatar-do-contato";
import { IconeWhatsApp, linkDoWhatsApp } from "./lead-side-panel";

/**
 * A coluna do meio.
 *
 * As bolhas e a caixa de resposta são as mesmas da ficha do lead, e não cópias
 * parecidas: status de envio, rolagem ancorada no fim e preservação do texto
 * em caso de erro são comportamentos que levaram tempo para ficar certos, e
 * uma segunda implementação começaria errando de novo.
 */
export function InboxChat({
  ficha,
  carregando,
  motivoParaNaoResponder,
  aoEnviar,
  aoVoltar,
  painelAberto,
  aoAlternarPainel,
  aoFechar,
}: {
  ficha: FichaDoLead | null;
  carregando: boolean;
  motivoParaNaoResponder: string | null;
  aoEnviar: () => void;
  /** Só aparece no telefone, onde a lista e a conversa não cabem juntas. */
  aoVoltar: () => void;
  painelAberto: boolean;
  aoAlternarPainel: () => void;
  /** Na gaveta do Kanban: um X no lugar do botão do painel. */
  aoFechar?: () => void;
}) {
  const nomeDaEtapa = useNomeDaEtapa();
  if (!ficha) {
    // Com a conversa a caminho, as bolhas aparecem em silhueta: a coluna já
    // fica com a forma que vai ter, e a troca não sacode a tela.
    if (carregando) {
      return (
        <div className="flex h-full flex-col bg-canvas">
          <div className="flex items-center gap-2.5 border-b border-line/60 bg-panel/60 px-4 py-2.5">
            <div className="flex-1">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="mt-1.5 h-3 w-44" />
            </div>
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <div className="flex-1 space-y-3 p-4">
            <Skeleton className="h-14 w-[70%] rounded-2xl" />
            <Skeleton className="ml-auto h-12 w-[60%] rounded-2xl" />
            <Skeleton className="h-10 w-[55%] rounded-2xl" />
          </div>
        </div>
      );
    }

    return (
      <div className="flex h-full items-center justify-center p-8">
        <p className="max-w-xs text-center text-corpo leading-relaxed text-ink-mute">
          Nenhuma conversa aberta.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      <header className="flex shrink-0 items-center gap-2.5 border-b border-line/60 bg-panel/60 px-4 py-2.5 backdrop-blur-xl">
        <button
          type="button"
          onClick={aoVoltar}
          aria-label="Voltar para a lista"
          // Só no telefone: a partir do tablet a lista está ao lado, e um botão de
          // voltar para algo que já está à vista confunde mais do que ajuda.
          className={`focus-ring -ml-1 h-8 w-8 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-ink/[0.06] hover:text-ink md:hidden ${aoFechar ? "hidden" : "inline-flex"}`}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>

        <AvatarDoContato nome={nomeDoLead(ficha)} fotoUrl={ficha.fotoUrl} tamanho="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-corpo font-semibold text-ink">{nomeDoLead(ficha)}</p>
          <p className="truncate text-rotulo tabular-nums text-ink-mute">
            {formataTelefone(ficha.normalizedPhone)}
            {ficha.metrics.lastMessageAt ? `, ${tempoRelativo(ficha.metrics.lastMessageAt)}` : ""}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Badge tone={ESTAGIO_TOM[ficha.status]}>{nomeDaEtapa(ficha.status)}</Badge>
          {ficha.disqualifiedAt ? <Badge tone="neutral">Descartado</Badge> : null}

          <Tooltip conteudo="Abrir no WhatsApp" lado="baixo">
            <a
              href={linkDoWhatsApp(ficha.normalizedPhone)}
              target="_blank"
              rel="noreferrer"
              aria-label="Abrir no WhatsApp"
              className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-ink/[0.06] hover:text-ink"
            >
              <IconeWhatsApp />
            </a>
          </Tooltip>
          {aoFechar ? (
            <Tooltip conteudo="Fechar (Esc)" lado="baixo">
              <button
                type="button"
                onClick={aoFechar}
                aria-label="Fechar a conversa"
                className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-ink/[0.06] hover:text-ink"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="h-4 w-4" aria-hidden>
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </Tooltip>
          ) : (
          <Tooltip conteudo={painelAberto ? "Esconder os dados do contato" : "Mostrar os dados do contato e a leitura da IA"} lado="baixo">
            <button
            type="button"
            onClick={aoAlternarPainel}
            aria-pressed={painelAberto}
            aria-label={painelAberto ? "Esconder painel do contato" : "Mostrar painel do contato"}
            // Vale também no telefone: a gaveta já funciona nesse tamanho, e o
            // contexto do lead ao lado da conversa é a razão de a caixa existir.
            className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-ink/[0.06] hover:text-ink"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M15 4v16" />
            </svg>
          </button>
          </Tooltip>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col px-4 py-3">
        <Conversation messages={ficha.messages} />
      </div>

      <div className="shrink-0 border-t border-line/60 bg-panel/60 px-4 py-3 backdrop-blur-xl">
        {/*
          `key` no lead: trocar de conversa precisa descartar o formulário
          anterior, ou o texto digitado numa conversa apareceria na próxima.
        */}
        <ReplyBox
          key={ficha.id}
          leadId={ficha.id}
          disabledReason={motivoParaNaoResponder}
          aoEnviar={aoEnviar}
          compacta
        />
      </div>
    </div>
  );
}

export function LinkParaFicha({ leadId }: { leadId: string }) {
  return (
    <Link
      href={`/vendas/contato/${leadId}`}
      target="_blank"
      className="focus-ring rounded-full px-2 py-1 text-rotulo font-medium text-ink-soft transition-colors hover:text-ink"
    >
      Ver ficha completa
    </Link>
  );
}
