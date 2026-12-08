"use client";

import { tempoRelativo } from "@/lib/relative-time";
import { formatCentsAsBRL } from "@/lib/currency";
import { attributionSourceLabel, AttributionSummary } from "@/lib/attribution";
import { hojeEmBrasilia } from "@/lib/medicao-de-leads";
import { Responsavel, situacaoDaProximaAcao } from "@/lib/leads/acompanhamento";
import { formataDia } from "@/lib/periodo";
import { TEMPERATURA_VISUAL, type LeituraDaIa } from "@/lib/conversas/tipos";
import { AvatarDoContato } from "@/components/contato/avatar-do-contato";
import { Tooltip } from "@/components/ui/tooltip";
import { Estagio } from "./estagios";
import { QuickActions } from "./quick-actions";
import { formataTelefone } from "@/lib/telefone";

export interface LeadCartao {
  id: string;
  name: string | null;
  normalizedPhone: string;
  fotoUrl?: string | null;
  status: Estagio;
  disqualifiedAt: string | null;
  lastContactAt: string;
  attribution: AttributionSummary | null;
  sale: { amountCents: number | null } | null;
  lastMessage: { text: string | null; direction: "INBOUND" | "OUTBOUND"; timestamp: string } | null;
  awaitingReply: boolean;
  responsavel: Responsavel | null;
  valorPotencialCentavos: number | null;
  proximaAcao: string | null;
  proximaAcaoEm: string | null;
  leituraDaIa?: Omit<LeituraDaIa, "etapa"> | null;
}

const COR_DA_PROXIMA_ACAO = { atrasada: "text-danger", hoje: "text-warning", futura: "text-ink-mute" } as const;

/**
 * O cartão do Kanban: quem é, de onde veio, o que a IA entendeu e o que fazer.
 *
 * Clicar abre a conversa na gaveta, sem sair do quadro. Com Ctrl ou Cmd, o
 * link abre a ficha completa em outra aba, como qualquer link.
 */
export function LeadCard({
  lead,
  indice,
  arrastavel,
  onArrastar,
  onOcupado,
  onAbrir,
}: {
  lead: LeadCartao;
  indice: number;
  arrastavel: boolean;
  onArrastar: (id: string | null) => void;
  onOcupado: (ocupado: boolean) => void;
  onAbrir: (id: string) => void;
}) {
  const nome = lead.name?.trim() || formataTelefone(lead.normalizedPhone);
  const situacao = situacaoDaProximaAcao(lead.proximaAcaoEm, hojeEmBrasilia());
  const ia = lead.leituraDaIa ?? null;
  const temperatura = ia?.temperatura ? TEMPERATURA_VISUAL[ia.temperatura] : null;
  const proximoPasso = lead.proximaAcao ?? ia?.proximoPasso ?? null;
  const origem = attributionSourceLabel(lead.attribution);

  return (
    <li
      draggable={arrastavel}
      onDragStart={(evento) => {
        evento.dataTransfer.effectAllowed = "move";
        evento.dataTransfer.setData("text/plain", lead.id);
        onArrastar(lead.id);
      }}
      onDragEnd={() => onArrastar(null)}
      className="animate-rise-in"
      style={{ animationDelay: `${Math.min(indice, 8) * 35}ms` }}
    >
      <a
        href={`/vendas/contato/${lead.id}`}
        onClick={(evento) => {
          if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.button !== 0) return;
          evento.preventDefault();
          onAbrir(lead.id);
        }}
        className={`focus-ring group relative block rounded-xl border bg-panel px-3 py-2.5 shadow-[0_1px_0_rgb(0_0_0/0.02)] transition-all duration-150 ease-soft hover:-translate-y-px hover:border-accent/40 hover:shadow-subtle ${
          lead.awaitingReply ? "border-warning/40" : "border-line"
        } ${arrastavel ? "cursor-grab active:cursor-grabbing" : ""}`}
      >
        <div className="flex items-center gap-2.5">
          <AvatarDoContato nome={nome} fotoUrl={lead.fotoUrl} tamanho="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-corpo font-semibold text-ink">{nome}</p>
            <div className="flex items-center gap-1.5 text-rotulo text-ink-mute">
              {/* Origem desconhecida ocupa a linha sem informar nada. */}
              {origem !== "Desconhecida" ? <span className="truncate">{origem}</span> : null}
              {lead.disqualifiedAt ? <span className="shrink-0">· Perdido</span> : null}
              {lead.sale?.amountCents ? (
                <span className="ml-auto shrink-0 text-apoio font-semibold tabular-nums text-success">{formatCentsAsBRL(lead.sale.amountCents)}</span>
              ) : lead.valorPotencialCentavos ? (
                <span className="ml-auto shrink-0 tabular-nums">{formatCentsAsBRL(lead.valorPotencialCentavos)}</span>
              ) : null}
            </div>
          </div>
        </div>

        {ia ? (
          <p className="mt-2 line-clamp-2 text-apoio leading-snug text-ink-soft">{ia.resumo}</p>
        ) : lead.lastMessage?.text ? (
          <p className="mt-2 truncate text-apoio text-ink-soft">
            {lead.lastMessage.direction === "OUTBOUND" ? <span className="text-ink-mute">Você: </span> : null}
            {lead.lastMessage.text}
          </p>
        ) : null}

        {proximoPasso ? (
          <p className={`mt-1.5 flex items-start gap-1 text-rotulo font-medium ${situacao ? COR_DA_PROXIMA_ACAO[situacao] : "text-accent"}`}>
            <span aria-hidden>→</span>
            <span className="line-clamp-1">
              {proximoPasso}
              {situacao === "futura" && lead.proximaAcaoEm ? `, ${formataDia(lead.proximaAcaoEm.slice(0, 10))}` : ""}
            </span>
          </p>
        ) : null}

        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-rotulo text-ink-mute">
          {temperatura ? (
            <Tooltip conteudo={temperatura.dica}>
              <span tabIndex={-1} className={`inline-flex items-center gap-1 rounded-full bg-panel-soft px-1.5 py-0.5 font-medium ${temperatura.texto}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${temperatura.ponto}`} aria-hidden />
                {temperatura.rotulo}
              </span>
            </Tooltip>
          ) : null}
          {ia?.vendaProvavel && !lead.sale ? (
            <Tooltip conteudo="A IA viu pagamento ou contrato fechado. Confirme em Vendas para contar no resultado.">
              <span tabIndex={-1} className="inline-flex rounded-full bg-success-soft px-1.5 py-0.5 font-medium text-success">
                Venda provável
              </span>
            </Tooltip>
          ) : null}
          {ia?.alerta ? (
            <Tooltip conteudo={ia.alerta}>
              <span tabIndex={-1} className="inline-flex rounded-full bg-danger-soft px-1.5 py-0.5 font-medium text-danger">
                Atenção
              </span>
            </Tooltip>
          ) : null}
          <span className="ml-auto shrink-0">
            {lead.awaitingReply && lead.lastMessage ? (
              <span className="inline-flex items-center gap-1 font-medium text-warning">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-current opacity-60 motion-safe:animate-ping" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
                </span>
                Espera {tempoRelativo(lead.lastMessage.timestamp).replace("há ", "")}
              </span>
            ) : (
              tempoRelativo(lead.lastContactAt)
            )}
          </span>
          {lead.responsavel ? (
            <Tooltip conteudo={`Responsável: ${lead.responsavel.name}`}>
              <span
                tabIndex={-1}
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-panel-soft text-[9px] font-semibold text-ink-soft ring-1 ring-line"
              >
                <span aria-hidden>{lead.responsavel.name.trim().charAt(0).toUpperCase()}</span>
                <span className="sr-only">Responsável: {lead.responsavel.name}</span>
              </span>
            </Tooltip>
          ) : null}
        </div>

        <QuickActions leadId={lead.id} status={lead.status} nome={nome} telefone={lead.normalizedPhone} onOcupado={onOcupado} />
      </a>
    </li>
  );
}
