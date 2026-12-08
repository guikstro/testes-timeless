"use client";

import { useState, useTransition } from "react";
import { Tooltip } from "@/components/ui/tooltip";
import { tempoRelativo } from "@/lib/relative-time";
import { Destinatario, SituacaoDosAvisos, TipoDeAviso, salvarAvisos, testarAviso } from "./acoes-dos-avisos";

const EVENTOS: { tipo: TipoDeAviso; rotulo: string; dica: string }[] = [
  {
    tipo: "contato_novo",
    rotulo: "Contato novo",
    dica: "Quando alguém manda a primeira mensagem, com nome, telefone e de onde veio.",
  },
  {
    tipo: "esperando",
    rotulo: "Esperando resposta",
    dica: "Quando a última mensagem é do contato e ninguém respondeu dentro do tempo escolhido.",
  },
  {
    tipo: "retorno",
    rotulo: "Hora de retomar",
    dica: "No dia marcado para retomar o contato, no início do expediente. Nada é enviado ao contato.",
  },
  { tipo: "reuniao", rotulo: "Reunião marcada", dica: "Quando o contato vai para Reunião, pela equipe ou pela IA." },
  {
    tipo: "venda_provavel",
    rotulo: "Venda vista pela IA",
    dica: "Quando a IA lê pagamento ou contrato fechado na conversa. A venda fica para confirmar em Vendas.",
  },
  { tipo: "venda", rotulo: "Venda confirmada", dica: "Quando a venda é confirmada no painel." },
  {
    tipo: "whatsapp_caiu",
    rotulo: "WhatsApp desconectou",
    dica: "Quando o WhatsApp do painel cai e as conversas param de chegar.",
  },
];

const ROTULO_DO_TIPO: Record<string, string> = {
  ...Object.fromEntries(EVENTOS.map((e) => [e.tipo, e.rotulo])),
  teste: "Teste",
};

const PADRAO: TipoDeAviso[] = ["contato_novo", "esperando", "retorno", "venda_provavel", "whatsapp_caiu"];

function novaPessoa(): Destinatario {
  return { nome: "", email: "", whatsapp: "", eventos: [...PADRAO], esperaMinutos: 30, ativo: true };
}

/**
 * Quem recebe avisos fora do painel e quais. O e-mail sai na hora; o
 * WhatsApp sai do número da Timeless e respeita a noite (22h às 7h), que
 * vira um resumo de manhã.
 */
export function AvisosForaDoPainel({ inicial, podeMudar }: { inicial: SituacaoDosAvisos; podeMudar: boolean }) {
  const [situacao, setSituacao] = useState(inicial);
  const [pessoas, setPessoas] = useState<Destinatario[]>(
    inicial.destinatarios.length
      ? inicial.destinatarios.map((d) => ({ ...d, email: d.email ?? "", whatsapp: d.whatsapp ?? "" }))
      : [],
  );
  const [mensagem, setMensagem] = useState<{ texto: string; erro?: boolean } | null>(null);
  const [testes, setTestes] = useState<Record<string, string>>({});
  const [pendente, inicia] = useTransition();
  const mudou =
    JSON.stringify(pessoas) !==
    JSON.stringify(situacao.destinatarios.map((d) => ({ ...d, email: d.email ?? "", whatsapp: d.whatsapp ?? "" })));

  const altera = (i: number, parte: Partial<Destinatario>) =>
    setPessoas((lista) => lista.map((p, j) => (j === i ? { ...p, ...parte } : p)));

  const salvar = () =>
    inicia(async () => {
      const r = await salvarAvisos(pessoas);
      if (r.erro || !r.situacao) return setMensagem({ texto: r.erro ?? "Não foi possível salvar.", erro: true });
      setSituacao(r.situacao);
      setPessoas(r.situacao.destinatarios.map((d) => ({ ...d, email: d.email ?? "", whatsapp: d.whatsapp ?? "" })));
      setMensagem({ texto: "Salvo. Use Enviar teste para conferir que chega." });
    });

  const testar = (id: string) =>
    inicia(async () => {
      const r = await testarAviso(id);
      const texto = r.erro
        ? r.erro
        : (r.resultado ?? [])
            .map((x) => `${x.canal === "EMAIL" ? "E-mail" : "WhatsApp"}: ${x.ok ? "enviado" : `não saiu (${x.erro})`}`)
            .join(". ");
      setTestes((t) => ({ ...t, [id]: texto || "Sem e-mail nem WhatsApp para testar." }));
    });

  return (
    <section className="surface mb-6 space-y-5 p-5">
      <div>
        <h2 className="text-corpo font-semibold text-ink">Avisos fora do painel</h2>
        <p className="mt-0.5 max-w-2xl text-apoio text-ink-mute">
          Quem recebe por e-mail ou WhatsApp quando algo importante acontece, mesmo com o painel fechado. O WhatsApp sai
          do número da Timeless e não manda nada das 22h às 7h: o que chegar à noite vai num resumo de manhã.
        </p>
        <div className="mt-2 flex flex-wrap gap-2 text-rotulo">
          <Situacao ok={situacao.emailPronto} sim="E-mail pronto" nao="E-mail ainda não ligado pela Timeless" />
          {situacao.whatsappLiberado ? (
            <Situacao
              ok={situacao.whatsappPronto}
              sim="WhatsApp da Timeless conectado"
              nao="WhatsApp da Timeless ainda não conectado"
            />
          ) : (
            <Situacao ok={false} sim="" nao="WhatsApp ainda não liberado pela Timeless" />
          )}
        </div>
        {!situacao.whatsappLiberado ? (
          <p className="mt-2 max-w-2xl text-apoio text-ink-mute">
            O WhatsApp dos avisos ainda não foi liberado pela Timeless para esta conta. Por enquanto, os avisos saem por
            e-mail.
          </p>
        ) : null}
      </div>

      {pessoas.length === 0 ? (
        <p className="rounded-xl bg-panel-soft px-4 py-3 text-apoio text-ink-soft">Ninguém recebe avisos ainda.</p>
      ) : null}

      <ul className="space-y-3">
        {pessoas.map((pessoa, i) => {
          const id = situacao.destinatarios[i]?.id === pessoa.id ? pessoa.id : undefined;
          return (
            <li key={pessoa.id ?? `nova-${i}`} className="rounded-xl border border-line p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Campo
                  rotulo="Nome"
                  valor={pessoa.nome}
                  aoMudar={(v) => altera(i, { nome: v })}
                  desabilitado={!podeMudar}
                  placeholder="Ex.: Dr. Quezado"
                />
                <Campo
                  rotulo="E-mail"
                  valor={pessoa.email ?? ""}
                  aoMudar={(v) => altera(i, { email: v })}
                  desabilitado={!podeMudar}
                  placeholder="nome@empresa.com.br"
                  tipo="email"
                />
                <Campo
                  rotulo="WhatsApp"
                  valor={pessoa.whatsapp ?? ""}
                  aoMudar={(v) => altera(i, { whatsapp: v })}
                  desabilitado={!podeMudar || !situacao.whatsappLiberado}
                  placeholder={situacao.whatsappLiberado ? "(85) 99999-0000" : "Não liberado"}
                  tipo="tel"
                />
              </div>

              <fieldset className="mt-3">
                <legend className="text-rotulo font-medium text-ink-soft">Avisar quando</legend>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {EVENTOS.map((evento) => {
                    const marcado = pessoa.eventos.includes(evento.tipo);
                    return (
                      <Tooltip key={evento.tipo} conteudo={evento.dica}>
                        <button
                          type="button"
                          disabled={!podeMudar}
                          aria-pressed={marcado}
                          onClick={() =>
                            altera(i, {
                              eventos: marcado
                                ? pessoa.eventos.filter((e) => e !== evento.tipo)
                                : [...pessoa.eventos, evento.tipo],
                            })
                          }
                          className={`focus-ring rounded-full border px-3 py-1 text-rotulo font-medium transition-colors disabled:opacity-60 ${
                            marcado
                              ? "border-accent bg-accent/10 text-accent"
                              : "border-line text-ink-mute hover:text-ink"
                          }`}
                        >
                          {evento.rotulo}
                        </button>
                      </Tooltip>
                    );
                  })}
                </div>
              </fieldset>

              <div className="mt-3 flex flex-wrap items-center gap-3 text-apoio text-ink-soft">
                {pessoa.eventos.includes("esperando") ? (
                  <label className="flex items-center gap-2">
                    Esperando há mais de
                    <select
                      disabled={!podeMudar}
                      value={pessoa.esperaMinutos}
                      onChange={(e) => altera(i, { esperaMinutos: Number(e.target.value) })}
                      className="focus-ring rounded-lg border border-line bg-panel px-2 py-1 text-apoio text-ink"
                    >
                      <option value={15}>15 minutos</option>
                      <option value={30}>30 minutos</option>
                      <option value={60}>1 hora</option>
                    </select>
                  </label>
                ) : null}
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    disabled={!podeMudar}
                    checked={pessoa.ativo}
                    onChange={(e) => altera(i, { ativo: e.target.checked })}
                    className="accent-[rgb(var(--accent))]"
                  />
                  Recebendo
                </label>
                <span className="ml-auto flex items-center gap-1">
                  {id && podeMudar ? (
                    <Tooltip
                      conteudo={
                        mudou
                          ? "Salve antes de testar"
                          : "Manda agora um aviso de exemplo para esta pessoa, no e-mail e no WhatsApp"
                      }
                    >
                      <button
                        type="button"
                        disabled={pendente || mudou}
                        onClick={() => testar(id)}
                        className="focus-ring rounded-lg border border-line px-3 py-1 text-rotulo font-medium text-ink-soft hover:text-ink disabled:opacity-50"
                      >
                        Enviar teste
                      </button>
                    </Tooltip>
                  ) : null}
                  {podeMudar ? (
                    <Tooltip conteudo="Tira esta pessoa da lista. Vale depois de salvar.">
                      <button
                        type="button"
                        onClick={() => setPessoas((lista) => lista.filter((_, j) => j !== i))}
                        className="focus-ring rounded-lg px-3 py-1 text-rotulo text-danger hover:bg-danger-soft"
                      >
                        Remover
                      </button>
                    </Tooltip>
                  ) : null}
                </span>
              </div>
              {id && testes[id] ? (
                <p className="mt-2 text-rotulo text-ink-soft" role="status">
                  {testes[id]}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>

      {mensagem ? (
        <p role="status" className={`text-apoio ${mensagem.erro ? "text-danger" : "text-success"}`}>
          {mensagem.texto}
        </p>
      ) : null}

      {podeMudar ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={salvar}
            disabled={pendente || !mudou}
            className="focus-ring rounded-xl bg-accent px-4 py-2 text-apoio font-semibold text-accent-contrast transition hover:brightness-105 disabled:opacity-50"
          >
            {pendente ? "Salvando" : "Salvar"}
          </button>
          {pessoas.length < situacao.limite ? (
            <button
              type="button"
              onClick={() => setPessoas((lista) => [...lista, novaPessoa()])}
              className="focus-ring rounded-xl border border-line px-4 py-2 text-apoio font-medium text-ink-soft hover:text-ink"
            >
              Adicionar pessoa
            </button>
          ) : (
            <span className="text-rotulo text-ink-mute">Até {situacao.limite} pessoas.</span>
          )}
        </div>
      ) : (
        <p className="text-apoio text-ink-mute">Só quem muda as configurações da conta pode mexer nos avisos.</p>
      )}

      {situacao.historico.length ? (
        <details className="border-t border-line pt-4">
          <summary className="cursor-pointer text-apoio font-medium text-ink">Últimos avisos enviados</summary>
          <ul className="mt-3 divide-y divide-line/60 text-apoio">
            {situacao.historico.map((aviso) => (
              <li key={aviso.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2">
                <span className="text-ink">{ROTULO_DO_TIPO[aviso.tipo] ?? aviso.tipo}</span>
                <span className="text-ink-mute">
                  {aviso.canal === "EMAIL" ? "E-mail" : "WhatsApp"} para {aviso.destinatario?.nome ?? "pessoa removida"}
                </span>
                <span className="ml-auto flex items-center gap-2">
                  <EstadoDoAviso aviso={aviso} />
                  <span className="text-rotulo text-ink-mute">{tempoRelativo(aviso.enviadoEm ?? aviso.createdAt)}</span>
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

function Campo({
  rotulo,
  valor,
  aoMudar,
  desabilitado,
  placeholder,
  tipo = "text",
}: {
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  desabilitado: boolean;
  placeholder: string;
  tipo?: string;
}) {
  return (
    <label className="block">
      <span className="text-rotulo font-medium text-ink-soft">{rotulo}</span>
      <input
        type={tipo}
        value={valor}
        disabled={desabilitado}
        placeholder={placeholder}
        onChange={(e) => aoMudar(e.target.value)}
        className="focus-ring mt-1 w-full rounded-xl border border-line bg-panel px-3 py-2 text-apoio text-ink placeholder:text-ink-mute disabled:cursor-not-allowed disabled:opacity-60"
      />
    </label>
  );
}

function Situacao({ ok, sim, nao }: { ok: boolean; sim: string; nao: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium ${ok ? "bg-success-soft text-success" : "bg-panel-soft text-ink-mute"}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-success" : "bg-ink-mute"}`} aria-hidden />
      {ok ? sim : nao}
    </span>
  );
}

function EstadoDoAviso({ aviso }: { aviso: SituacaoDosAvisos["historico"][number] }) {
  if (aviso.situacao === "ENVIADO")
    return (
      <span className="rounded-full bg-success-soft px-2 py-0.5 text-rotulo font-medium text-success">Enviado</span>
    );
  if (aviso.situacao === "FALHOU")
    return (
      <Tooltip conteudo={aviso.erro ?? "Não saiu depois de três tentativas."}>
        <span tabIndex={0} className="rounded-full bg-danger-soft px-2 py-0.5 text-rotulo font-medium text-danger">
          Não saiu
        </span>
      </Tooltip>
    );
  return (
    <Tooltip
      conteudo={`Sai ${new Date(aviso.enviarEm) > new Date() ? `às ${new Date(aviso.enviarEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : "em instantes"}, junto com os outros pendentes.`}
    >
      <span tabIndex={0} className="rounded-full bg-panel-soft px-2 py-0.5 text-rotulo font-medium text-ink-mute">
        Aguardando
      </span>
    </Tooltip>
  );
}
