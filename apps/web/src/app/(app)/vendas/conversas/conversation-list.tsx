"use client";

import { useEffect, useRef } from "react";
import { useNomeDaEtapa } from "@/components/vocabulario-contexto";
import { ATRASO_SEGUNDOS, FiltroDaCaixa, ItemDaCaixa, nomeDoLead, TEMPERATURA_VISUAL } from "@/lib/conversas/tipos";
import { AvatarDoContato } from "@/components/contato/avatar-do-contato";
import { tempoRelativo } from "@/lib/relative-time";
import { situacaoDaProximaAcao } from "@/lib/leads/acompanhamento";
import { GrupoDePilulas } from "@/components/ui/pill-group";
import { LinhaDeConversaEsqueleto } from "@/components/ui/skeleton";

const FILTROS: { valor: FiltroDaCaixa; rotulo: string; explicacao: string }[] = [
  { valor: "unread", rotulo: "Esperando", explicacao: "Quem mandou mensagem e ainda não teve resposta" },
  { valor: "all", rotulo: "Todas", explicacao: "Todas as conversas, da mais recente para a mais antiga" },
  // A especificação pedia "Aguardando", mas pela definição de não lida os dois
  // filtros seriam a mesma coisa: toda não lida está aguardando. Aqui este
  // significa "espera há mais de trinta minutos", que é o ponto vermelho.
  {
    valor: "awaiting",
    rotulo: "Atrasadas",
    explicacao: "Sem resposta há mais de trinta minutos, com a espera começada no período escolhido",
  },
];

/**
 * Como cada conversa se apresenta em um ponto colorido.
 *
 * A cor sozinha não carrega a informação: o texto acompanha no atributo de
 * título e na leitura de tela, porque quem não distingue verde de vermelho
 * precisa saber qual conversa está atrasada.
 */
function estado(item: ItemDaCaixa): { texto: string | null; cor: string; descricao: string } {
  if (item.esperandoHaSegundos !== null && item.esperandoHaSegundos >= ATRASO_SEGUNDOS) {
    return {
      texto: `Esperando ${duracaoCurta(item.esperandoHaSegundos)}`,
      cor: "text-danger",
      descricao: "Sem resposta há mais de trinta minutos",
    };
  }
  if (item.awaitingReply) return { texto: null, cor: "", descricao: "Aguardando resposta" };
  return { texto: null, cor: "", descricao: "Em dia" };
}

/** Só o retorno de hoje ou atrasado aparece na lista; o futuro fica na ficha. */
function retornoDoItem(item: ItemDaCaixa): "hoje" | "atrasada" | null {
  if (item.lead.disqualifiedAt) return null;
  const situacao = situacaoDaProximaAcao(item.proximaAcaoEm ?? null, hojeEmBrasilia());
  return situacao === "futura" ? null : situacao;
}

function hojeEmBrasilia(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

/** "40 min", "2 h", "3 d": quanto tempo a pessoa está esperando. */
function duracaoCurta(segundos: number): string {
  const minutos = Math.floor(segundos / 60);
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `${horas} h`;
  return `${Math.floor(horas / 24)} d`;
}

export function ConversationList({
  itens,
  selecionado,
  aoSelecionar,
  busca,
  aoBuscar,
  filtro,
  aoFiltrar,
  carregando,
  truncado,
}: {
  itens: ItemDaCaixa[];
  selecionado: string | null;
  aoSelecionar: (leadId: string) => void;
  busca: string;
  aoBuscar: (termo: string) => void;
  filtro: FiltroDaCaixa;
  aoFiltrar: (filtro: FiltroDaCaixa) => void;
  carregando: boolean;
  truncado: boolean;
}) {
  const nomeDaEtapa = useNomeDaEtapa();
  const lista = useRef<HTMLDivElement>(null);
  // Ao trocar de conversa (ou chegar por um link), a aberta fica à vista na lista.
  useEffect(() => {
    lista.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  }, [selecionado, carregando]);
  return (
    <div ref={lista} className="flex h-full min-h-0 flex-col border-r border-line/70 bg-panel">
      <div className="shrink-0 space-y-2.5 border-b border-line/60 p-3">
        <label className="relative block">
          <span className="sr-only">Buscar conversa por nome ou telefone</span>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.9}
            strokeLinecap="round"
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-mute"
            aria-hidden
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            value={busca}
            onChange={(evento) => aoBuscar(evento.target.value)}
            placeholder="Buscar"
            className="focus-ring w-full rounded-full border border-line bg-panel-soft/60 py-2 pl-9 pr-3 text-corpo text-ink placeholder:text-ink-mute"
          />
        </label>

        <GrupoDePilulas
          className="flex w-full"
          ativo={filtro}
          opcoes={FILTROS.map((opcao) => ({
            chave: opcao.valor,
            rotulo: opcao.rotulo,
            titulo: opcao.explicacao,
            aoClicar: () => aoFiltrar(opcao.valor),
          }))}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {carregando && itens.length === 0 ? (
          // Silhueta em vez da palavra "carregando": a lista mantém a altura
          // e não pula quando as conversas chegam.
          Array.from({ length: 7 }).map((_, i) => <LinhaDeConversaEsqueleto key={i} />)
        ) : itens.length === 0 ? (
          <p className="px-4 py-10 text-center text-corpo text-ink-mute">
            {busca ? "Nenhuma conversa com esse termo." : "Nenhuma conversa ainda."}
          </p>
        ) : (
          <ul>
            {itens.map((item) => {
              const marca = estado(item);
              const retorno = retornoDoItem(item);
              const ativo = item.lead.id === selecionado;
              const naoLida = item.unreadCount > 0;

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => aoSelecionar(item.lead.id)}
                    aria-current={ativo ? "true" : undefined}
                    className={`focus-ring relative flex w-full gap-3 border-b border-line/50 px-3.5 py-3 text-left transition-colors ${
                      ativo ? "bg-accent/[0.07]" : "hover:bg-panel-soft/70"
                    }`}
                  >
                    {/* Barra na borda esquerda: o mesmo sinal de item ativo da barra lateral. */}
                    {ativo && <span className="absolute inset-y-0 left-0 w-[3px] rounded-r bg-accent" />}

                    <span className="relative shrink-0">
                      <AvatarDoContato nome={nomeDoLead(item.lead)} fotoUrl={item.lead.fotoUrl} tamanho="md" />
                    </span>
                    {marca.texto ? null : <span className="sr-only">{marca.descricao}.</span>}

                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={`truncate text-corpo text-ink ${naoLida ? "font-semibold" : "font-medium"}`}>
                          {nomeDoLead(item.lead)}
                        </span>
                        {/* Quem espera há mais de trinta minutos mostra há quanto tempo, em texto: o ponto colorido não dizia o que era. */}
                        {marca.texto ? (
                          <span className={`shrink-0 text-rotulo font-medium ${marca.cor}`} title={marca.descricao}>
                            {marca.texto}
                          </span>
                        ) : item.lastMessage ? (
                          <span
                            className={`shrink-0 text-rotulo ${naoLida ? "font-medium text-accent" : "text-ink-mute"}`}
                          >
                            {tempoRelativo(item.lastMessage.timestamp)}
                          </span>
                        ) : null}
                      </span>

                      <span className="mt-0.5 flex items-center gap-1.5 text-rotulo text-ink-mute">
                        <span className="min-w-0 truncate">{item.origem ?? "Origem não identificada"}</span>
                        <span aria-hidden>·</span>
                        <span className="shrink-0">
                          {item.lead.disqualifiedAt ? "Perdido" : nomeDaEtapa(item.lead.status)}
                        </span>
                        {retorno ? (
                          <>
                            <span aria-hidden>·</span>
                            <span
                              className={`shrink-0 font-medium ${retorno === "atrasada" ? "text-danger" : "text-warning"}`}
                            >
                              {retorno === "atrasada" ? "Retorno atrasado" : "Retomar hoje"}
                            </span>
                          </>
                        ) : null}
                        {item.ia?.temperatura ? (
                          <span
                            className={`ml-auto inline-flex shrink-0 items-center gap-1 font-medium ${TEMPERATURA_VISUAL[item.ia.temperatura].texto}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${TEMPERATURA_VISUAL[item.ia.temperatura].ponto}`}
                              aria-hidden
                            />
                            {TEMPERATURA_VISUAL[item.ia.temperatura].rotulo}
                          </span>
                        ) : null}
                      </span>

                      <span className="mt-1 flex items-center justify-between gap-2">
                        <span className={`truncate text-apoio ${naoLida ? "text-ink-soft" : "text-ink-mute"}`}>
                          {item.lastMessage?.direction === "OUTBOUND" ? "Você: " : ""}
                          {item.lastMessage?.text ?? "Sem mensagens"}
                        </span>
                        {naoLida && (
                          <span className="inline-flex min-w-[1.15rem] shrink-0 items-center justify-center rounded-full bg-accent px-1 text-rotulo font-semibold leading-[1.15rem] text-accent-contrast">
                            {item.unreadCount > 9 ? "9+" : item.unreadCount}
                          </span>
                        )}
                      </span>
                      {item.ia?.vendaProvavel ? (
                        <span className="mt-1.5 inline-flex rounded-full bg-success-soft px-2 py-0.5 text-rotulo font-medium text-success">
                          A IA viu uma venda
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {/*
          Dizer que a lista foi cortada, e por qual critério.

          Sem isto, "não achei" e "não procurei além daqui" viram a mesma frase
          para quem lê. E a frase muda com o filtro porque a ordem muda: em
          atrasadas a lista vem de quem espera há mais tempo, não de quem
          escreveu por último, e prometer "mais recentes" ali seria mentir
          justamente na tela feita para achar quem foi esquecido.
        */}
        {truncado && (
          <p className="border-t border-line/50 px-4 py-3 text-rotulo leading-relaxed text-ink-mute">
            {filtro === "awaiting"
              ? "Mostrando quem espera há mais tempo. Use a busca para achar alguém específico."
              : "Mostrando as conversas mais recentes. Use a busca para encontrar uma mais antiga."}
          </p>
        )}
      </div>
    </div>
  );
}
