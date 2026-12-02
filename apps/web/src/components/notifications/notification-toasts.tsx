"use client";

import Link from "next/link";
import { useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { EventoDeNotificacao, ROTULO_POR_TIPO } from "@/lib/notifications/tipos";
import { corDaNotificacao, IconeDaNotificacao } from "./notification-icons";
import { useNotificacoes } from "./notification-provider";

/** Tempo na tela antes de sair sozinho. */
const DURACAO_MS = 5000;
/** Teto de cartões visíveis: acima disso o canto da tela vira uma parede. */
const NA_PILHA = 3;

export function NotificationToasts() {
  const { avisosNaTela, dispensarAviso } = useNotificacoes();
  const visiveis = avisosNaTela.slice(-NA_PILHA);

  return (
    <div
      // `polite` e não `assertive`: um lead novo é importante, não é uma
      // emergência que justifique interromper a leitura em curso.
      aria-live="polite"
      className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-[min(22rem,calc(100vw-2.5rem))] flex-col gap-2"
    >
      {visiveis.map((aviso) => (
        <Aviso
          key={aviso.chave}
          evento={aviso.evento}
          aoDispensar={() => dispensarAviso(aviso.chave)}
        />
      ))}
    </div>
  );
}

/**
 * Venda detectada: o ícone entra com mola e um anel verde se abre por trás.
 * É o único aviso que comemora, porque é o resultado que o painel existe para mostrar.
 */
function IconeDeVenda() {
  const reduzido = useReducedMotion();
  return (
    <span className="relative mt-0.5 flex shrink-0 text-success">
      {reduzido ? null : (
        <motion.span
          className="absolute inset-0 rounded-full border-2 border-current"
          initial={{ scale: 0.6, opacity: 0.8 }}
          animate={{ scale: 2.2, opacity: 0 }}
          transition={{ duration: 0.9, ease: "easeOut", delay: 0.15 }}
          aria-hidden
        />
      )}
      <motion.span
        className="relative"
        initial={reduzido ? false : { scale: 0.4, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 420, damping: 16 }}
      >
        <IconeDaNotificacao tipo="lead.won" />
      </motion.span>
    </span>
  );
}

function Aviso({ evento, aoDispensar }: { evento: EventoDeNotificacao; aoDispensar: () => void }) {
  useEffect(() => {
    const relogio = setTimeout(aoDispensar, DURACAO_MS);
    return () => clearTimeout(relogio);
  }, [aoDispensar]);

  const conteudo = (
    <>
      {evento.type === "lead.won" ? (
        <IconeDeVenda />
      ) : (
        <span className={`mt-0.5 shrink-0 ${corDaNotificacao(evento.type)}`}>
          <IconeDaNotificacao tipo={evento.type} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-apoio font-medium text-ink-mute">
          {ROTULO_POR_TIPO[evento.type]}
        </span>
        <span className="mt-0.5 block truncate text-corpo font-medium text-ink">{evento.title}</span>
        {evento.body ? (
          <span className="mt-0.5 block truncate text-apoio text-ink-soft">{evento.body}</span>
        ) : null}
      </span>
    </>
  );

  const classe = `pointer-events-auto flex w-full animate-rise-in gap-2.5 rounded-2xl border bg-panel p-3 text-left shadow-lifted ${
    evento.type === "lead.won" ? "border-success-line" : "border-line"
  }`;

  return (
    <div className="relative">
      {/*
        Clicável quando há lead: o valor de um aviso de lead novo está em
        chegar na conversa em um toque, e não em ser lido e esquecido.
      */}
      {evento.leadId ? (
        <Link href={`/vendas/contato/${evento.leadId}`} onClick={aoDispensar} className={`focus-ring ${classe}`}>
          {conteudo}
        </Link>
      ) : (
        <div className={classe}>{conteudo}</div>
      )}

      <button
        type="button"
        onClick={aoDispensar}
        aria-label="Dispensar aviso"
        className="focus-ring pointer-events-auto absolute right-1.5 top-1.5 rounded-full p-1 text-ink-mute transition-colors hover:text-ink"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="h-3 w-3" aria-hidden>
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
