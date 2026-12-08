"use client";

import Link from "next/link";
import { FormEvent, useState, useTransition } from "react";
import { tempoRelativo } from "@/lib/relative-time";
import { Tooltip } from "@/components/ui/tooltip";
import { removerCrm, salvarCrm, SituacaoDoCrm, testarCrm } from "./acoes";

const EVENTOS: { chave: string; rotulo: string; dica: string }[] = [
  { chave: "contato.novo", rotulo: "Contato novo", dica: "Quando alguém manda a primeira mensagem no WhatsApp." },
  {
    chave: "contato.qualificado",
    rotulo: "Interesse real",
    dica: "Quando o contato passa para Qualificado, por alguém da equipe ou pela IA.",
  },
  {
    chave: "contato.reuniao_marcada",
    rotulo: "Reunião marcada",
    dica: "Quando um horário, consulta ou visita é combinado.",
  },
  { chave: "contato.virou_cliente", rotulo: "Virou cliente", dica: "Quando a venda é confirmada." },
];

const EXEMPLO = `{
  "evento": "contato.novo",
  "enviadoEm": "2026-12-07T14:12:00.000Z",
  "contato": {
    "id": "…",
    "nome": "Maria Souza",
    "telefone": "+5585999812441",
    "etapa": "NEW",
    "origem": "ANUNCIO",
    "fonte": "Google",
    "campanha": "Trabalhista",
    "anuncio": "…",
    "termo": "advogado trabalhista",
    "primeiroContatoEm": "…",
    "ultimaMensagem": "Fui demitida, vocês atendem?",
    "linkNoPainel": "https://…/vendas/conversas?lead=…"
  }
}`;

export function FormularioDoCrm({
  inicial,
  podeMudar,
  daEquipe,
}: {
  inicial: SituacaoDoCrm;
  podeMudar: boolean;
  daEquipe: boolean;
}) {
  const [situacao, setSituacao] = useState(inicial);
  const [url, setUrl] = useState(inicial.url ?? "");
  const [eventos, setEventos] = useState<string[]>(inicial.eventos);
  const [ativo, setAtivo] = useState(inicial.configurado ? inicial.ativo : true);
  const [segredo, setSegredo] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<{ texto: string; erro?: boolean } | null>(null);
  const [pendente, iniciar] = useTransition();

  function salvar(evento: FormEvent, novoSegredo = false) {
    evento.preventDefault();
    setMensagem(null);
    iniciar(async () => {
      const r = await salvarCrm({ url, eventos, ativo, novoSegredo });
      if (r.erro || !r.situacao) return setMensagem({ texto: r.erro ?? "Não foi possível salvar.", erro: true });
      setSituacao(r.situacao);
      if (r.situacao.segredo) setSegredo(r.situacao.segredo);
      setMensagem({ texto: "Salvo." });
    });
  }

  function testar() {
    setMensagem(null);
    iniciar(async () => {
      const r = await testarCrm();
      if (r.erro || !r.situacao) return setMensagem({ texto: r.erro ?? "Não foi possível testar.", erro: true });
      setSituacao(r.situacao);
      setMensagem(
        r.situacao.ultimoErro
          ? { texto: r.situacao.ultimoErro, erro: true }
          : { texto: `O CRM recebeu o contato de teste (resposta ${r.situacao.ultimoStatus}).` },
      );
    });
  }

  function remover() {
    if (!window.confirm("Remover a conexão com o CRM? Os contatos deixam de ser enviados.")) return;
    iniciar(async () => {
      const r = await removerCrm();
      if (r.erro) return setMensagem({ texto: r.erro, erro: true });
      setSituacao({
        ...situacao,
        configurado: false,
        url: null,
        ultimoEnvioEm: null,
        ultimoErro: null,
        ultimoStatus: null,
      });
      setUrl("");
      setSegredo(null);
      setMensagem({ texto: "Conexão removida." });
    });
  }

  return (
    <div className="mt-6 space-y-5">
      <form onSubmit={salvar} className="surface space-y-5 p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-corpo font-semibold text-ink">Enviar contatos para o CRM</h2>
          <EstadoDoEnvio situacao={situacao} />
        </div>

        <label className="block">
          <span className="text-apoio font-medium text-ink">Endereço do webhook do CRM</span>
          <span className="mt-0.5 block text-rotulo text-ink-mute">
            No CRM, procure por webhook de entrada, integração por URL ou API. RD Station, Kommo, HubSpot, Pipedrive e
            Bitrix24 têm.
          </span>
          <input
            type="url"
            required
            disabled={!podeMudar}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://"
            className="focus-ring mt-2 w-full rounded-xl border border-line bg-panel px-3 py-2 text-corpo text-ink placeholder:text-ink-mute"
          />
        </label>

        <fieldset>
          <legend className="text-apoio font-medium text-ink">O que enviar</legend>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {EVENTOS.map((e) => (
              <Tooltip key={e.chave} conteudo={e.dica}>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2 text-apoio text-ink-soft hover:border-accent/40">
                  <input
                    type="checkbox"
                    disabled={!podeMudar}
                    checked={eventos.includes(e.chave)}
                    onChange={(ev) =>
                      setEventos((atual) =>
                        ev.target.checked ? [...atual, e.chave] : atual.filter((x) => x !== e.chave),
                      )
                    }
                    className="accent-[rgb(var(--accent))]"
                  />
                  {e.rotulo}
                </label>
              </Tooltip>
            ))}
          </div>
        </fieldset>

        <label className="flex items-center gap-2 text-apoio text-ink-soft">
          <input
            type="checkbox"
            disabled={!podeMudar}
            checked={ativo}
            onChange={(e) => setAtivo(e.target.checked)}
            className="accent-[rgb(var(--accent))]"
          />
          Envio ligado
        </label>

        {segredo ? (
          <div className="rounded-xl border border-warning-line bg-warning-soft p-3">
            <p className="text-apoio font-medium text-ink">Chave de assinatura</p>
            <p className="mt-0.5 text-rotulo text-ink-mute">
              Aparece só agora. Cada envio leva o cabeçalho X-Timeless-Assinatura com o HMAC SHA-256 do corpo feito com
              esta chave; o CRM ou o n8n podem conferir.
            </p>
            <code className="mt-2 block select-all break-all rounded-lg bg-panel px-2.5 py-1.5 text-rotulo text-ink">
              {segredo}
            </code>
          </div>
        ) : null}

        {mensagem ? (
          <p role="status" className={`text-apoio ${mensagem.erro ? "text-danger" : "text-success"}`}>
            {mensagem.texto}
          </p>
        ) : null}

        {podeMudar ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={pendente || !url.trim()}
              className="focus-ring rounded-xl bg-accent px-4 py-2 text-apoio font-semibold text-accent-contrast transition hover:brightness-105 disabled:opacity-50"
            >
              {pendente ? "Salvando" : "Salvar"}
            </button>
            {situacao.configurado ? (
              <>
                <Tooltip conteudo="Manda um contato de exemplo para o CRM e mostra a resposta">
                  <button
                    type="button"
                    onClick={testar}
                    disabled={pendente}
                    className="focus-ring rounded-xl border border-line px-4 py-2 text-apoio font-medium text-ink-soft hover:text-ink disabled:opacity-50"
                  >
                    Enviar teste
                  </button>
                </Tooltip>
                <Tooltip conteudo="Gera uma chave nova. A antiga para de valer na hora.">
                  <button
                    type="button"
                    onClick={(e) => salvar(e as unknown as FormEvent, true)}
                    disabled={pendente}
                    className="focus-ring rounded-xl px-3 py-2 text-apoio text-ink-mute hover:text-ink disabled:opacity-50"
                  >
                    Trocar a chave
                  </button>
                </Tooltip>
                <button
                  type="button"
                  onClick={remover}
                  disabled={pendente}
                  className="focus-ring ml-auto rounded-xl px-3 py-2 text-apoio text-danger hover:bg-danger-soft disabled:opacity-50"
                >
                  Remover
                </button>
              </>
            ) : null}
          </div>
        ) : (
          <p className="text-apoio text-ink-mute">Só quem gerencia as integrações pode mudar esta conexão.</p>
        )}
      </form>

      <details className="surface p-5">
        <summary className="cursor-pointer text-corpo font-semibold text-ink">O que o CRM recebe</summary>
        <p className="mt-2 text-apoio text-ink-soft">
          Um POST em JSON por evento, com até três tentativas quando o CRM não responde.
        </p>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-panel-soft p-3 text-rotulo leading-relaxed text-ink-soft">
          {EXEMPLO}
        </pre>
      </details>

      {daEquipe ? (
        <Link
          href="/ajustes/conexoes/sales"
          className="surface focus-ring flex items-center justify-between gap-4 p-5 hover:bg-panel"
        >
          <span>
            <span className="block text-corpo font-semibold text-ink">E a volta: vendas do CRM para o painel</span>
            <span className="mt-0.5 block text-apoio text-ink-mute">
              Quando o CRM marca a venda como ganha, ela entra aqui e conta no custo por cliente.
            </span>
          </span>
          <span className="shrink-0 text-corpo font-medium text-accent">Configurar</span>
        </Link>
      ) : null}
    </div>
  );
}

function EstadoDoEnvio({ situacao }: { situacao: SituacaoDoCrm }) {
  if (!situacao.configurado)
    return (
      <span className="rounded-full bg-panel-soft px-2.5 py-0.5 text-rotulo font-medium text-ink-mute">
        Não conectado
      </span>
    );
  if (!situacao.ativo)
    return (
      <span className="rounded-full bg-panel-soft px-2.5 py-0.5 text-rotulo font-medium text-ink-mute">Desligado</span>
    );
  if (situacao.ultimoErro)
    return (
      <Tooltip conteudo={situacao.ultimoErro}>
        <span tabIndex={0} className="rounded-full bg-danger-soft px-2.5 py-0.5 text-rotulo font-medium text-danger">
          Último envio falhou
        </span>
      </Tooltip>
    );
  return (
    <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-rotulo font-medium text-success">
      {situacao.ultimoEnvioEm ? `Enviado ${tempoRelativo(situacao.ultimoEnvioEm)}` : "Conectado"}
    </span>
  );
}
