"use client";

import { useNomeDaEtapa } from "@/components/vocabulario-contexto";
import Link from "next/link";
import { ReactNode, useState, useTransition } from "react";
import { attributionCampaignLabel, attributionSourceLabel } from "@/lib/attribution";
import { formatCentsAsBRL } from "@/lib/currency";
import { formatDuration, responseSpeedTone, SPEED_TONE_CLASSES } from "@/lib/duration";
import { EstagioDoLead, FichaDoLead, LeituraDaIa, nomeDoLead, TEMPERATURA_VISUAL } from "@/lib/conversas/tipos";
import { dataCompleta, tempoRelativo } from "@/lib/relative-time";
import { formataTelefone } from "@/lib/telefone";
import { Tooltip } from "@/components/ui/tooltip";
import { AvatarDoContato } from "@/components/contato/avatar-do-contato";
import { marcarRetorno, moverEstagio, type PrazoDoRetorno } from "../(funil)/funil/actions";
import { situacaoDaProximaAcao } from "@/lib/leads/acompanhamento";
import { formataDia } from "@/lib/periodo";

const ROTULO_DO_EVENTO: Record<string, string> = {
  LEAD_CREATED: "Chegou",
  CONVERSATION_STARTED: "Conversa iniciada",
  MESSAGE_RECEIVED: "Mensagem recebida",
  QUALIFIED: "Interesse real",
  MEETING_SCHEDULED: "Reunião marcada",
  DISQUALIFIED: "Marcado como perdido",
  REACTIVATED: "Voltou a falar",
  SALE_DETECTED: "Venda detectada",
  REVENUE_DETECTED: "Receita registrada",
  ATTENDANCE_STARTED: "Atendimento iniciado",
  OWNER_ASSIGNED: "Responsável definido",
};

const ETAPAS: { chave: EstagioDoLead; dica: string }[] = [
  { chave: "NEW", dica: "Chegou e ainda não teve resposta." },
  { chave: "IN_PROGRESS", dica: "A equipe já respondeu." },
  { chave: "QUALIFIED", dica: "Tem interesse real e perfil para comprar." },
  { chave: "MEETING_SCHEDULED", dica: "Horário, consulta ou visita combinados." },
  { chave: "WON", dica: "Pagou ou fechou contrato." },
];
const ORDEM: Record<EstagioDoLead, number> = { NEW: 0, IN_PROGRESS: 1, QUALIFIED: 2, MEETING_SCHEDULED: 3, WON: 4 };

/** Link do WhatsApp para responder pelo celular ou pelo WhatsApp Web. */
export function linkDoWhatsApp(telefone: string): string {
  return `https://wa.me/${telefone.replace(/\D/g, "")}`;
}

/**
 * A coluna da direita: quem é, o que a IA entendeu da conversa, em que etapa
 * está e de onde veio. Na ordem em que quem atende precisa saber.
 */
export function LeadSidePanel({
  ficha,
  leitura,
  lendo,
  avisoDaIa,
  aoMudar,
}: {
  ficha: FichaDoLead;
  leitura: LeituraDaIa | null;
  lendo: boolean;
  avisoDaIa: string | null;
  /** Depois de mover a etapa: a tela relê a ficha e a lista. */
  aoMudar: () => void;
}) {
  const { metrics } = ficha;
  const nome = nomeDoLead(ficha);
  const tomDaResposta = SPEED_TONE_CLASSES[responseSpeedTone(metrics.firstResponseSeconds)];

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto border-l border-line/70 bg-panel">
      <div className="flex flex-col items-center border-b border-line/60 px-4 pb-4 pt-5 text-center">
        <AvatarDoContato nome={nome} fotoUrl={ficha.fotoUrl} tamanho="lg" />
        <h2 className="mt-2.5 max-w-full truncate font-display text-destaque font-semibold text-ink">{nome}</h2>
        <p className="text-apoio tabular-nums text-ink-mute">{formataTelefone(ficha.normalizedPhone)}</p>
        <p className="mt-0.5 text-rotulo text-ink-mute">Chegou {tempoRelativo(ficha.firstContactAt)}</p>

        <div className="mt-3 flex items-center gap-1.5">
          <Tooltip conteudo="Abre esta conversa no WhatsApp do celular ou do computador">
            <a
              href={linkDoWhatsApp(ficha.normalizedPhone)}
              target="_blank"
              rel="noreferrer"
              className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-apoio font-medium text-ink-soft transition-colors hover:border-accent/40 hover:text-ink"
            >
              <IconeWhatsApp />
              WhatsApp
            </a>
          </Tooltip>
          <Tooltip conteudo="Abre a ficha com o histórico inteiro e os dados de venda">
            <Link
              href={`/vendas/contato/${ficha.id}`}
              target="_blank"
              className="focus-ring inline-flex items-center rounded-full border border-line px-3 py-1.5 text-apoio font-medium text-ink-soft transition-colors hover:border-accent/40 hover:text-ink"
            >
              Ficha completa
            </Link>
          </Tooltip>
        </div>
      </div>

      <div className="space-y-3 p-3">
        <LeituraDaIaCard leitura={leitura} lendo={lendo} aviso={avisoDaIa} vendaConfirmada={Boolean(ficha.sale)} />

        <Etapas ficha={ficha} aoMudar={aoMudar} />

        <Retorno ficha={ficha} aoMudar={aoMudar} />

        <Painel titulo="De onde veio">
          <Linha rotulo="Origem" valor={attributionSourceLabel(ficha.attribution)} />
          <Linha
            rotulo="Campanha"
            valor={ficha.adReferences.campaign?.name ?? attributionCampaignLabel(ficha.attribution)}
          />
          {ficha.adReferences.ad ? (
            <Linha rotulo="Anúncio" valor={ficha.adReferences.ad.name ?? ficha.adReferences.ad.externalId} />
          ) : null}
          {ficha.attribution?.trackingClick?.trackingLink ? (
            <Linha rotulo="Link" valor={ficha.attribution.trackingClick.trackingLink.name} />
          ) : null}
        </Painel>

        <Painel titulo="Atendimento">
          <div className="grid grid-cols-2 gap-3">
            <Numero
              rotulo="Primeira resposta"
              valor={formatDuration(metrics.firstResponseSeconds)}
              classe={tomDaResposta}
            />
            <Numero rotulo="Mensagens" valor={`${metrics.inboundCount + metrics.outboundCount}`} />
          </div>
          {ficha.responsavel ? <Linha rotulo="Responsável" valor={ficha.responsavel.name} /> : null}
          {ficha.sale ? <Linha rotulo="Venda" valor={formatCentsAsBRL(ficha.sale.amountCents)} /> : null}
        </Painel>

        {ficha.events.length ? (
          <details className="group rounded-2xl border border-line/70 bg-panel-soft/40 p-3.5">
            <summary className="flex cursor-pointer list-none items-center justify-between text-apoio font-medium text-ink-mute">
              Histórico
              <span className="text-rotulo transition-transform group-open:rotate-180" aria-hidden>
                ▾
              </span>
            </summary>
            <ol className="mt-2.5 space-y-2">
              {[...ficha.events]
                .reverse()
                .slice(0, 12)
                .map((evento) => (
                  <li key={evento.id} className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-apoio text-ink-soft">
                      {ROTULO_DO_EVENTO[evento.type] ?? evento.type}
                    </span>
                    <span className="shrink-0 text-rotulo text-ink-mute" title={dataCompleta(evento.occurredAt)}>
                      {tempoRelativo(evento.occurredAt)}
                    </span>
                  </li>
                ))}
            </ol>
          </details>
        ) : null}
      </div>
    </div>
  );
}

function LeituraDaIaCard({
  leitura,
  lendo,
  aviso,
  vendaConfirmada,
}: {
  leitura: LeituraDaIa | null;
  lendo: boolean;
  aviso: string | null;
  vendaConfirmada: boolean;
}) {
  const temperatura = leitura?.temperatura ? TEMPERATURA_VISUAL[leitura.temperatura] : null;
  return (
    <section className="rounded-2xl border border-accent/25 bg-accent/[0.04] p-3.5" aria-live="polite">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="inline-flex items-center gap-1.5 text-apoio font-semibold text-accent">
          <IconeIa />
          Leitura da IA
        </h3>
        {temperatura ? (
          <Tooltip conteudo={temperatura.dica}>
            <span
              tabIndex={0}
              className={`focus-ring inline-flex items-center gap-1 rounded-full bg-panel px-2 py-0.5 text-rotulo font-semibold ${temperatura.texto}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${temperatura.ponto}`} aria-hidden />
              {temperatura.rotulo}
            </span>
          </Tooltip>
        ) : null}
      </div>

      {leitura ? (
        <>
          <p className="text-corpo leading-snug text-ink">{leitura.resumo}</p>
          {leitura.proximoPasso ? (
            <p className="mt-2 flex gap-1.5 text-apoio text-ink-soft">
              <span className="shrink-0 font-semibold text-ink">Próximo passo:</span>
              <span>{leitura.proximoPasso}</span>
            </p>
          ) : null}
          {leitura.alerta ? (
            <p className="mt-2 rounded-lg bg-danger-soft px-2.5 py-1.5 text-apoio text-danger">{leitura.alerta}</p>
          ) : null}
          {leitura.vendaProvavel && !vendaConfirmada ? (
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg bg-success-soft px-2.5 py-2">
              <span className="text-apoio text-success">
                Venda provável{leitura.valorCentavos ? ` de ${formatCentsAsBRL(leitura.valorCentavos)}` : ""}
              </span>
              <Tooltip conteudo="A IA não conta a venda sozinha. Confirme para ela entrar no resultado.">
                <Link
                  href="/vendas/a-confirmar"
                  className="focus-ring rounded-md bg-success px-2 py-1 text-rotulo font-semibold text-white"
                >
                  Confirmar
                </Link>
              </Tooltip>
            </div>
          ) : null}
          <p className="mt-2 text-rotulo text-ink-mute">
            {lendo ? "Lendo as mensagens novas" : `Lida ${tempoRelativo(leitura.updatedAt)}`}
          </p>
        </>
      ) : lendo ? (
        <div className="space-y-1.5" aria-label="A IA está lendo a conversa">
          <span className="block h-3 w-full animate-pulse rounded bg-accent/10" />
          <span className="block h-3 w-4/5 animate-pulse rounded bg-accent/10" />
          <span className="block h-3 w-3/5 animate-pulse rounded bg-accent/10" />
        </div>
      ) : (
        <p className="text-apoio text-ink-mute">{aviso ?? "Ainda sem leitura. A IA lê quando chega mensagem nova."}</p>
      )}
      {leitura && aviso && !lendo ? <p className="mt-1 text-rotulo text-ink-mute">{aviso}</p> : null}
    </section>
  );
}

function Etapas({ ficha, aoMudar }: { ficha: FichaDoLead; aoMudar: () => void }) {
  const nomeDaEtapa = useNomeDaEtapa();
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const atual = ORDEM[ficha.status];

  function mover(destino: Exclude<EstagioDoLead, "NEW">) {
    setErro(null);
    iniciar(async () => {
      const resultado = await moverEstagio(ficha.id, destino);
      if (resultado?.error) setErro(resultado.error);
      else aoMudar();
    });
  }

  return (
    <Painel titulo={ficha.disqualifiedAt ? "Etapa (marcado como perdido)" : "Etapa"}>
      <ol className={`space-y-1 ${pendente ? "opacity-60" : ""}`}>
        {ETAPAS.map((etapa) => {
          const ordem = ORDEM[etapa.chave];
          const feita = ordem < atual;
          const aqui = ordem === atual;
          const podeIr = ordem > atual && etapa.chave !== "NEW";
          const conteudo = (
            <>
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[9px] ${
                  aqui
                    ? "border-accent bg-accent text-accent-contrast"
                    : feita
                      ? "border-accent/50 bg-accent/15 text-accent"
                      : "border-line bg-panel"
                }`}
                aria-hidden
              >
                {feita ? "✓" : ""}
              </span>
              <span
                className={`flex-1 text-left ${aqui ? "font-semibold text-ink" : feita ? "text-ink-soft" : "text-ink-mute"}`}
              >
                {nomeDaEtapa(etapa.chave)}
              </span>
              {podeIr ? (
                <span className="text-rotulo text-ink-mute opacity-0 transition-opacity group-hover:opacity-100">
                  Mover
                </span>
              ) : null}
            </>
          );
          return (
            <li key={etapa.chave}>
              {podeIr ? (
                <Tooltip conteudo={`Mover para ${nomeDaEtapa(etapa.chave)}. ${etapa.dica}`}>
                  <button
                    type="button"
                    disabled={pendente}
                    onClick={() => mover(etapa.chave as Exclude<EstagioDoLead, "NEW">)}
                    className="focus-ring group flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-apoio transition-colors hover:bg-panel"
                  >
                    {conteudo}
                  </button>
                </Tooltip>
              ) : (
                <div className="flex items-center gap-2 px-1.5 py-1 text-apoio" title={etapa.dica}>
                  {conteudo}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {erro ? <p className="mt-1.5 text-rotulo text-danger">{erro}</p> : null}
    </Painel>
  );
}

const PRAZOS: { prazo: Exclude<PrazoDoRetorno, "limpar">; rotulo: string }[] = [
  { prazo: "amanha", rotulo: "Amanhã" },
  { prazo: "dois-dias", rotulo: "Em 2 dias" },
  { prazo: "semana", rotulo: "Em 1 semana" },
];

/**
 * Lembrar de retomar o contato. Só marca a data: no dia, no início do
 * expediente, a equipe recebe o aviso. Nada é enviado ao contato.
 */
function Retorno({ ficha, aoMudar }: { ficha: FichaDoLead; aoMudar: () => void }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [marcado, setMarcado] = useState<{ proximaAcaoEm: string | null; leadId: string }>({
    proximaAcaoEm: ficha.proximaAcaoEm,
    leadId: ficha.id,
  });
  // Trocou de conversa: vale o que veio na ficha nova.
  const proximaAcaoEm = marcado.leadId === ficha.id ? marcado.proximaAcaoEm : ficha.proximaAcaoEm;
  const situacao = situacaoDaProximaAcao(proximaAcaoEm, hojeEmBrasilia());

  function marcar(prazo: PrazoDoRetorno) {
    setErro(null);
    iniciar(async () => {
      const resultado = await marcarRetorno(ficha.id, prazo);
      if ("error" in resultado) {
        setErro(resultado.error);
        return;
      }
      setMarcado({ proximaAcaoEm: resultado.proximaAcaoEm, leadId: ficha.id });
      aoMudar();
    });
  }

  return (
    <Painel titulo="Retomar o contato">
      {proximaAcaoEm && situacao ? (
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-apoio text-ink">
            <span
              aria-hidden
              className={`h-1.5 w-1.5 rounded-full ${situacao === "atrasada" ? "bg-danger" : situacao === "hoje" ? "bg-warning" : "bg-accent"}`}
            />
            {situacao === "atrasada"
              ? `Atrasado desde ${formataDia(proximaAcaoEm.slice(0, 10))}`
              : situacao === "hoje"
                ? "Retomar hoje"
                : `Lembrete para ${formataDia(proximaAcaoEm.slice(0, 10))}`}
          </p>
          <button
            type="button"
            disabled={pendente}
            onClick={() => marcar("limpar")}
            className="focus-ring rounded-md px-1.5 py-0.5 text-rotulo text-ink-mute hover:text-ink"
          >
            Tirar
          </button>
        </div>
      ) : null}
      <div className={`flex flex-wrap gap-1.5 ${pendente ? "opacity-60" : ""}`}>
        {PRAZOS.map(({ prazo, rotulo }) => (
          <button
            key={prazo}
            type="button"
            disabled={pendente}
            onClick={() => marcar(prazo)}
            className="focus-ring rounded-full border border-line px-2.5 py-1 text-rotulo text-ink-soft transition-colors hover:border-ink-mute hover:text-ink"
          >
            {rotulo}
          </button>
        ))}
      </div>
      <p className="mt-2 text-rotulo text-ink-mute">
        O aviso chega à equipe no início do expediente. Nada é enviado ao contato.
      </p>
      {erro ? <p className="mt-1.5 text-rotulo text-danger">{erro}</p> : null}
    </Painel>
  );
}

function hojeEmBrasilia(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

function Painel({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line/70 bg-panel-soft/40 p-3.5">
      <h3 className="mb-2 text-apoio font-medium text-ink-mute">{titulo}</h3>
      {children}
    </section>
  );
}

function Numero({ rotulo, valor, classe }: { rotulo: string; valor: string; classe?: string }) {
  return (
    <div>
      <p className="text-rotulo text-ink-mute">{rotulo}</p>
      <p className={`mt-0.5 text-destaque font-semibold tabular-nums ${classe ?? "text-ink"}`}>{valor}</p>
    </div>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <dt className="shrink-0 text-apoio text-ink-mute">{rotulo}</dt>
      <dd className="min-w-0 truncate text-right text-apoio text-ink-soft">{valor}</dd>
    </div>
  );
}

export function IconeIa() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5"
      aria-hidden
    >
      <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
    </svg>
  );
}

export function IconeWhatsApp() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5"
      aria-hidden
    >
      <path d="M21 11.5a8.4 8.4 0 01-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1121 11.5z" />
    </svg>
  );
}
