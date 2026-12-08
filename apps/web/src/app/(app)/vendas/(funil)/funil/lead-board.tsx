"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Tooltip } from "@/components/ui/tooltip";
import { lerConversasPendentes } from "../../acoes-da-ia";
import { IconeIa } from "../../conversas/lead-side-panel";
import { GavetaDaConversa } from "./gaveta-da-conversa";
import { APARENCIA, Estagio, ORDEM } from "./estagios";
import { nomeDaEtapa } from "@/lib/etapas";
import type { Vocabulario } from "@/lib/vocabulario";
import { LeadCard, LeadCartao } from "./lead-card";
import { LiveRefresh } from "./live-refresh";
import { moverEstagio } from "./actions";
import { formatCentsAsBRL } from "@/lib/currency";



/**
 * Quadro do funil.
 *
 * As colunas são os estágios, na ordem em que o negócio acontece, então a
 * própria tela ensina o funil. Arrastar move o lead adiante.
 *
 * O estágio só anda para frente, que é regra do domínio e não limitação da
 * tela: um lead que já comprou não "volta" a ser novo. Por isso a coluna
 * recusa visualmente o que não pode receber, em vez de aceitar o gesto e
 * mostrar erro depois.
 */
export interface ColunaDoQuadro {
  estagio: Estagio;
  itens: LeadCartao[];
  /** Total no servidor, que pode ser maior que o carregado. */
  total: number;
}

/** O que dizer numa coluna sem ninguém: quando e por que alguém aparece ali, nas palavras do negócio. */
function dicasDasColunas(v: Vocabulario): Partial<Record<Estagio, string>> {
  return {
    NEW: "Quem chamar pelas campanhas e links aparece aqui, em tempo real.",
    IN_PROGRESS: "Assim que a equipe responder, o contato passa para cá.",
    QUALIFIED: "Arraste para cá quem é uma oportunidade real para o negócio.",
    MEETING_SCHEDULED: `Quem já tem horário marcado fica aqui.`,
    WON: `Quem ${v.verboDoFechamento} fica aqui.`,
  };
}

/** O título de cada coluna; agendamento e fechamento falam a língua do cliente. */
function tituloDaColuna(estagio: Estagio, v: Vocabulario): string {
  return nomeDaEtapa(estagio, v, true);
}

/** O que cada coluna quer dizer, ao passar o mouse no título. */
const DICA_DO_TITULO: Record<Estagio, string> = {
  NEW: "Chegou e ainda não teve resposta.",
  IN_PROGRESS: "A equipe já respondeu; ainda sem interesse claro.",
  QUALIFIED: "Tem interesse real e perfil para comprar.",
  MEETING_SCHEDULED: "Horário, consulta ou visita combinados.",
  WON: "Venda confirmada de quem chegou no período. A aba Vendas conta pela data da venda, por isso os totais podem ser diferentes.",
};

export function LeadBoard({
  colunas,
  vocabulario,
  motivoParaNaoResponder = null,
  pendentesDaIa = 0,
  iaDisponivel = true,
}: {
  colunas: ColunaDoQuadro[];
  vocabulario: Vocabulario;
  motivoParaNaoResponder?: string | null;
  /** Conversas com mensagem nova que a IA ainda não leu. */
  pendentesDaIa?: number;
  iaDisponivel?: boolean;
}) {
  const [aberto, setAberto] = useState<string | null>(null);
  const [lendoComIa, iniciarLeitura] = useTransition();
  const [resultadoDaIa, setResultadoDaIa] = useState<{ texto: string; erro?: boolean } | null>(null);

  // `?lead=` abre a conversa direto, para um aviso ou link compartilhado.
  useEffect(() => {
    const lead = new URL(window.location.href).searchParams.get("lead");
    if (lead) setAberto(lead);
  }, []);

  const abrir = useCallback((id: string | null) => {
    setAberto(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("lead", id);
    else url.searchParams.delete("lead");
    window.history.replaceState(null, "", url);
  }, []);

  function lerComIa() {
    setResultadoDaIa(null);
    iniciarLeitura(async () => {
      const resultado = await lerConversasPendentes();
      setResultadoDaIa(resultado);
      router.refresh();
    });
  }

  const DICA_DA_COLUNA_VAZIA = dicasDasColunas(vocabulario);
  const router = useRouter();
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [sobre, setSobre] = useState<Estagio | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // Alguém digitando uma resposta segura a atualização automática, para o
  // quadro não recarregar por baixo e apagar o texto.
  const [ocupado, setOcupado] = useState(false);
  const [pendente, iniciar] = useTransition();
  // No celular cabe uma etapa por vez: empilhadas, era preciso rolar todos os
  // cartões de "Novos" para chegar em "Qualificados".
  const [etapaNoCelular, setEtapaNoCelular] = useState<Estagio>(colunas[0]?.estagio ?? "NEW");

  const todos = colunas.flatMap((coluna) => coluna.itens);
  const leadArrastado = todos.find((lead) => lead.id === arrastando) ?? null;

  function podeReceber(destino: Estagio): boolean {
    if (!leadArrastado) return false;
    return ORDEM[destino] > ORDEM[leadArrastado.status];
  }

  function soltar(destino: Estagio) {
    setSobre(null);
    const lead = leadArrastado;
    setArrastando(null);
    // NEW nunca é destino: o funil só anda para frente, então nada volta
    // para "novo". O tipo estreito aqui é o que garante isso em compilação.
    if (!lead || destino === "NEW" || !podeReceber(destino)) return;

    setErro(null);
    iniciar(async () => {
      const resultado = await moverEstagio(lead.id, destino);
      if (resultado?.error) setErro(resultado.error);
      else router.refresh();
    });
  }

  return (
    <div className="relative">
      <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
        {resultadoDaIa ? (
          <p role="status" className={`mr-auto text-apoio ${resultadoDaIa.erro ? "text-danger" : "text-ink-soft"}`}>
            {resultadoDaIa.texto}
          </p>
        ) : null}
        {iaDisponivel ? (
          <Tooltip
            conteudo="A IA lê as conversas com mensagem nova, escreve o resumo e o próximo passo, move o card para a frente e aponta vendas para você confirmar. Ela também faz isso sozinha a cada 20 minutos."
            lado="baixo"
          >
            <button
              type="button"
              onClick={lerComIa}
              disabled={lendoComIa}
              className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/[0.06] px-3 py-1.5 text-apoio font-medium text-accent transition-colors hover:bg-accent/[0.1] disabled:opacity-60"
            >
              <IconeIa />
              {lendoComIa ? "A IA está lendo" : "Ler conversas com a IA"}
              {pendentesDaIa > 0 && !lendoComIa ? (
                <span className="rounded-full bg-accent px-1.5 text-rotulo font-semibold leading-5 text-accent-contrast">{pendentesDaIa}</span>
              ) : null}
            </button>
          </Tooltip>
        ) : null}
        {/* Arrastar, digitar ou ler uma conversa segura a atualização: recarregar
            por baixo da mão de quem trabalha é pior que atrasar um minuto. */}
        <LiveRefresh pausado={ocupado || arrastando !== null || pendente || aberto !== null} />
      </div>

      <GavetaDaConversa
        leadId={aberto}
        motivoParaNaoResponder={motivoParaNaoResponder}
        aoFechar={() => abrir(null)}
        aoMudar={() => router.refresh()}
      />

      {erro ? (
        <p role="alert" className="mb-3 rounded-xl bg-red-500/10 px-4 py-2.5 text-corpo text-danger">
          {erro}
        </p>
      ) : null}

      <div role="tablist" aria-label="Etapas" className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:hidden">
        {colunas.map((coluna) => {
          const ativa = coluna.estagio === etapaNoCelular;
          return (
            <button
              key={coluna.estagio}
              type="button"
              role="tab"
              aria-selected={ativa}
              onClick={() => setEtapaNoCelular(coluna.estagio)}
              className={`focus-ring shrink-0 rounded-full border px-3 py-1.5 text-apoio font-medium ${
                ativa ? "border-ink bg-ink text-canvas" : "border-line bg-panel text-ink-soft"
              }`}
            >
              {tituloDaColuna(coluna.estagio, vocabulario)} <span className="tabular-nums opacity-70">{coluna.total}</span>
            </button>
          );
        })}
      </div>

      <div className={`grid grid-cols-1 gap-4 transition-opacity duration-200 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[repeat(5,minmax(14.5rem,1fr))] xl:overflow-x-auto xl:pb-2 ${pendente ? "opacity-60" : ""}`}>
        {colunas.map((coluna) => {
          const { cor } = APARENCIA[coluna.estagio];
          const titulo = tituloDaColuna(coluna.estagio, vocabulario);
          const daColuna = coluna.itens;
          const recebe = arrastando !== null && podeReceber(coluna.estagio);
          const recusa = arrastando !== null && !podeReceber(coluna.estagio);
          // Soma do valor só com a coluna inteira carregada: metade da coluna
          // somada pareceria o total e não é.
          const valor =
            coluna.total === daColuna.length
              ? daColuna.reduce((s, l) => s + (l.sale?.amountCents ?? l.valorPotencialCentavos ?? 0), 0)
              : 0;

          return (
            <section
              key={coluna.estagio}
              onDragOver={(evento) => {
                if (!recebe) return;
                // Sem o preventDefault o navegador recusa o solte por padrão.
                evento.preventDefault();
                setSobre(coluna.estagio);
              }}
              onDragLeave={() => setSobre((atual) => (atual === coluna.estagio ? null : atual))}
              onDrop={(evento) => {
                evento.preventDefault();
                soltar(coluna.estagio);
              }}
              className={`${coluna.estagio === etapaNoCelular ? "flex" : "hidden sm:flex"} min-h-[10rem] flex-col rounded-2xl border p-2 transition-all duration-200 ease-soft ${
                sobre === coluna.estagio
                  ? "border-accent bg-accent/[0.06] ring-4 ring-accent/10"
                  : recebe
                    ? "border-dashed border-accent/40 bg-panel-soft/40"
                    : recusa
                      ? "border-transparent bg-panel-soft/20 opacity-50"
                      : "border-transparent bg-panel-soft/40"
              }`}
            >
              <header className="mb-2 flex items-baseline gap-2 px-1.5 pt-1">
                <span className={`h-2 w-2 shrink-0 self-center rounded-full ${cor}`} aria-hidden />
                <Tooltip conteudo={DICA_DO_TITULO[coluna.estagio]}>
                  <h2 tabIndex={0} className="focus-ring cursor-help rounded text-corpo font-medium text-ink">{titulo}</h2>
                </Tooltip>
                <span
                  className="text-corpo tabular-nums text-ink-mute"
                  title={coluna.total > daColuna.length ? `${daColuna.length} de ${coluna.total} carregados` : undefined}
                >
                  {coluna.total}
                </span>
                {valor > 0 ? <span className="ml-auto text-apoio tabular-nums text-ink-mute">{formatCentsAsBRL(valor)}</span> : null}
              </header>
              {/* O Kanban conta por quem chegou no período; a aba Vendas, pela data da venda. Sem isso, os dois totais pareciam brigar. */}
              {coluna.estagio === "WON" ? (
                <p className="-mt-1 mb-2 px-1.5 text-rotulo text-ink-mute">De quem chegou no período. A aba Vendas conta pela data da venda.</p>
              ) : null}

              <ul className="flex flex-1 flex-col gap-1.5">
                {daColuna.map((lead, indice) => (
                  <LeadCard
                    key={lead.id}
                    lead={lead}
                    indice={indice}
                    // Quem já comprou não tem para onde ir; arrastar seria um
                    // gesto que nunca dá certo.
                    arrastavel={lead.status !== "WON" && !lead.disqualifiedAt}
                    onArrastar={setArrastando}
                    onOcupado={setOcupado}
                    onAbrir={abrir}
                  />
                ))}

                {daColuna.length === 0 ? (
                  <li className="flex items-center justify-center rounded-xl border border-dashed border-line/60 px-4 py-6 text-center text-apoio leading-snug text-ink-mute">
                    {recebe ? "Solte aqui" : DICA_DA_COLUNA_VAZIA[coluna.estagio] ?? "Vazio"}
                  </li>
                ) : null}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
