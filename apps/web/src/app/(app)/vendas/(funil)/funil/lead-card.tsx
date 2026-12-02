"use client";

import Link from "next/link";
import { tempoRelativo } from "@/lib/relative-time";
import { formatCentsAsBRL } from "@/lib/currency";
import { attributionSourceLabel, AttributionSummary } from "@/lib/attribution";
import { hojeEmBrasilia } from "@/lib/medicao-de-leads";
import { Responsavel, situacaoDaProximaAcao } from "@/lib/leads/acompanhamento";
import { formataDia } from "@/lib/periodo";
import { Estagio } from "./estagios";
import { QuickActions } from "./quick-actions";
import { formataTelefone } from "@/lib/telefone";

export interface LeadCartao {
  id: string;
  name: string | null;
  normalizedPhone: string;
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
}

const COR_DA_PROXIMA_ACAO = { atrasada: "text-danger", hoje: "text-warning", futura: "text-ink-mute" } as const;

/**
 * Cor derivada do nome, estável entre recarregamentos.
 *
 * Não é enfeite: numa coluna de cartões parecidos, a mancha de cor é o que o
 * olho usa para reencontrar um lead depois de rolar. Precisa ser sempre a
 * mesma para a pessoa, então sai de uma soma dos caracteres e não de sorteio.
 */
const TONS = [
  "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  "bg-amber-500/15 text-warning",
  "bg-emerald-500/15 text-success",
  "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300",
];

function tomDoNome(nome: string): string {
  let soma = 0;
  for (let i = 0; i < nome.length; i += 1) soma += nome.charCodeAt(i);
  return TONS[soma % TONS.length];
}

export function LeadCard({
  lead,
  indice,
  arrastavel,
  onArrastar,
  onOcupado,
}: {
  lead: LeadCartao;
  indice: number;
  arrastavel: boolean;
  onArrastar: (id: string) => void;
  onOcupado: (ocupado: boolean) => void;
}) {
  const nome = lead.name?.trim() || "Sem nome";
  const inicial = nome.charAt(0).toUpperCase();
  const situacao = situacaoDaProximaAcao(lead.proximaAcaoEm, hojeEmBrasilia());

  return (
    <li
      draggable={arrastavel}
      onDragStart={(evento) => {
        evento.dataTransfer.effectAllowed = "move";
        // Alguns navegadores só iniciam o arraste se houver dado no evento.
        evento.dataTransfer.setData("text/plain", lead.id);
        onArrastar(lead.id);
      }}
      // A entrada escalonada dá vida ao carregamento sem custar leitura: o
      // atraso é curto e para no oitavo cartão, senão o fim da coluna demora.
      className="animate-rise-in"
      style={{ animationDelay: `${Math.min(indice, 8) * 35}ms` }}
    >
      {/*
        Cartão baixo, no jeito do Attio: nome e valor em destaque, o resto em
        letra pequena. As ações aparecem por cima, no hover, sem ocupar altura.
      */}
      <Link
        href={`/vendas/contato/${lead.id}`}
        className="focus-ring group relative block rounded-xl border border-line bg-panel px-3 py-2.5 transition-colors duration-150 ease-soft hover:border-accent/40"
      >
        <div className="flex items-center gap-2">
          <span
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-semibold ${tomDoNome(nome)}`}
            aria-hidden
          >
            {inicial}
          </span>
          <p className="min-w-0 flex-1 truncate text-corpo font-medium text-ink">{nome}</p>
          {lead.sale?.amountCents ? (
            <span className="shrink-0 text-corpo font-semibold tabular-nums text-ink">{formatCentsAsBRL(lead.sale.amountCents)}</span>
          ) : lead.valorPotencialCentavos ? (
            // Mais apagado que a venda: é o que o contato pode valer, não o que pagou.
            <span className="shrink-0 text-apoio tabular-nums text-ink-mute" title="Valor potencial">
              {formatCentsAsBRL(lead.valorPotencialCentavos)}
            </span>
          ) : null}
        </div>

        {lead.lastMessage?.text ? (
          <p className="mt-1 truncate text-apoio text-ink-soft">
            {lead.lastMessage.direction === "OUTBOUND" ? <span className="text-ink-mute">Você: </span> : null}
            {lead.lastMessage.text}
          </p>
        ) : (
          <p className="mt-1 truncate text-apoio tabular-nums text-ink-mute">{formataTelefone(lead.normalizedPhone)}</p>
        )}

        {lead.proximaAcao || situacao ? (
          <p className={`mt-1 truncate text-rotulo font-medium ${situacao ? COR_DA_PROXIMA_ACAO[situacao] : "text-ink-mute"}`}>
            {situacao === "atrasada" ? "Atrasada: " : situacao === "hoje" ? "Hoje: " : "Próxima: "}
            {lead.proximaAcao ?? "próxima ação"}
            {situacao === "futura" && lead.proximaAcaoEm ? `, ${formataDia(lead.proximaAcaoEm.slice(0, 10))}` : ""}
          </p>
        ) : null}

        <div className="mt-2 flex items-center gap-2 text-rotulo text-ink-mute">
          <span className="min-w-0 truncate">{attributionSourceLabel(lead.attribution)}</span>
          {lead.disqualifiedAt ? <span className="shrink-0">· Perdido</span> : null}
          <span className="ml-auto shrink-0">
            {lead.awaitingReply ? (
              /*
                Transforma a lista em fila de trabalho: o tempo de espera é a
                informação que decide o que fazer primeiro.
              */
              <span className="inline-flex items-center gap-1 font-medium text-warning">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-current opacity-60 motion-safe:animate-ping" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
                </span>
                Espera {tempoRelativo(lead.lastMessage!.timestamp).replace("há ", "")}
              </span>
            ) : (
              tempoRelativo(lead.lastContactAt)
            )}
          </span>
          {lead.responsavel ? (
            <span
              className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-panel-soft text-[9px] font-semibold text-ink-soft ring-1 ring-line"
              title={`Responsável: ${lead.responsavel.name}`}
            >
              <span aria-hidden>{lead.responsavel.name.trim().charAt(0).toUpperCase()}</span>
              <span className="sr-only">Responsável: {lead.responsavel.name}</span>
            </span>
          ) : null}
        </div>

        {/*
          Dentro do link de propósito: as ações precisam do hover do cartão
          para aparecer. Cada botão cancela a navegação no próprio clique.
        */}
        <QuickActions leadId={lead.id} status={lead.status as Estagio} nome={nome} onOcupado={onOcupado} />
      </Link>
    </li>
  );
}
