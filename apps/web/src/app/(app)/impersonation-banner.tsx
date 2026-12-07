"use client";

import { useState } from "react";

/**
 * Sinal de que o operador está agindo DENTRO de um cliente.
 *
 * Era uma faixa de 56 pixels no topo. Virou três sinais discretos, distribuídos
 * onde o olho já passa, porque uma barra de cor forte no topo é justamente o
 * tipo de elemento que se aprende a ignorar depois de dez minutos.
 *
 * Este é o primeiro sinal: um fio colado na borda superior da janela. Não
 * ocupa espaço do conteúdo e fica na visão periférica o tempo todo. Os outros
 * dois vivem na barra lateral (identidade trocada e botão de saída).
 *
 * O âmbar é escolha, não enfeite: verde diria "tudo certo" e vermelho diria
 * "erro", quando o que precisa ser dito é "atenção, esta não é a sua conta".
 */
export function ImpersonationHairline() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] bg-gradient-to-r from-amber-500/50 via-amber-400 to-amber-500/50"
    />
  );
}

/**
 * Trocar de cliente sem passar pela área da Timeless.
 *
 * A lista só é buscada ao abrir: ela vem da administração e custa uma
 * consulta. A troca em si é `trocar-cliente`, que entra no novo cliente e só
 * então encerra a visita atual.
 */
export function TrocarDeCliente({ atual, collapsedLabelClassName = "" }: { atual: string; collapsedLabelClassName?: string }) {
  const [aberto, setAberto] = useState(false);
  const [clientes, setClientes] = useState<{ id: string; nome: string }[] | null>(null);
  const [trocandoPara, setTrocandoPara] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function abre() {
    const proximo = !aberto;
    setAberto(proximo);
    setErro(null);
    if (!proximo || clientes) return;
    try {
      const resposta = await fetch("/api/auth/clientes-da-visita", { cache: "no-store" });
      const corpo = (await resposta.json()) as { clientes: { id: string; nome: string }[]; semSessao?: boolean };
      if (corpo.semSessao) setErro("A sessão da Timeless venceu. Encerre a visita e entre de novo.");
      setClientes(corpo.clientes.filter((c) => c.nome !== atual));
    } catch {
      setErro("Não foi possível carregar os clientes agora.");
      setClientes([]);
    }
  }

  async function troca(id: string) {
    setErro(null);
    setTrocandoPara(id);
    try {
      const resposta = await fetch("/api/auth/trocar-cliente", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: id }),
      });
      const corpo = (await resposta.json()) as { destino?: string; erro?: string };
      if (resposta.ok && corpo.destino) {
        window.location.href = corpo.destino;
        return;
      }
      setErro(corpo.erro ?? "Não foi possível trocar de cliente agora.");
    } catch {
      setErro("Não foi possível trocar de cliente agora.");
    }
    setTrocandoPara(null);
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => void abre()}
        aria-expanded={aberto}
        title="Ir para outro cliente sem encerrar a visita"
        className="focus-ring flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-corpo text-amber-300 transition-all duration-200 ease-soft hover:bg-nav-soft active:scale-[0.98]"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0" aria-hidden>
          <path d="M7 7h13l-4-4M17 17H4l4 4" />
        </svg>
        <span className={collapsedLabelClassName}>Trocar de cliente</span>
      </button>
      {aberto ? (
        <div className={`mx-1 mb-1 max-h-64 overflow-y-auto rounded-xl border border-line/70 bg-panel p-1 ${collapsedLabelClassName}`}>
          {clientes === null ? (
            <p className="px-3 py-2 text-apoio text-ink-mute">Carregando os clientes</p>
          ) : clientes.length === 0 && !erro ? (
            <p className="px-3 py-2 text-apoio text-ink-mute">Nenhum outro cliente no seu escopo.</p>
          ) : (
            <ul>
              {clientes.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    disabled={trocandoPara !== null}
                    onClick={() => void troca(c.id)}
                    className="focus-ring w-full truncate rounded-lg px-3 py-2 text-left text-corpo text-ink transition-colors hover:bg-panel-soft disabled:opacity-50"
                  >
                    {trocandoPara === c.id ? `Entrando em ${c.nome}` : c.nome}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {erro ? <p className="px-3 py-2 text-apoio text-danger">{erro}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Botão de saída, no rodapé da barra lateral junto dos outros controles de
 * sessão. É onde a pessoa já procura por "sair", em vez de flutuar numa faixa.
 *
 * O que ele faz mudou quando a administração virou site próprio. Antes, ele
 * restaurava a sessão do operador a partir de cookies estacionados aqui.
 * Agora não há o que restaurar: a sessão do operador nunca saiu do site da
 * administração, que continua aberto na aba de onde ele veio. Sair daqui é
 * só encerrar a sessão deste cliente.
 */
export function LeaveClientButton({ collapsedLabelClassName = "" }: { collapsedLabelClassName?: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function leave() {
    setError(null);
    setPending(true);

    let destino = "/login?motivo=saiu-do-cliente";
    try {
      const resposta = await fetch("/api/auth/encerrar-visita", { method: "POST" });
      destino = (await resposta.json()).destino ?? destino;
    } catch {
      // Sem resposta, cai no login: é o lado seguro.
    }

    // Navegação completa: a área da Timeless carrega com a sessão devolvida.
    window.location.href = destino;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void leave()}
        disabled={pending}
        title="Encerrar a visita a este cliente"
        aria-busy={pending || undefined}
        className="focus-ring flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-corpo text-amber-300 transition-all duration-200 ease-soft hover:bg-nav-soft active:scale-[0.98] disabled:opacity-50"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0" aria-hidden>
          <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
        </svg>
        <span className={collapsedLabelClassName}>{pending ? "Saindo" : "Encerrar visita"}</span>
      </button>
      {error ? <p className={`px-3 text-apoio text-danger ${collapsedLabelClassName}`}>{error}</p> : null}
    </>
  );
}
