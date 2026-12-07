"use client";

import { useEffect, useRef, useState } from "react";
import { Tooltip } from "@/components/ui/tooltip";

function minutos(segundos: number): string {
  const total = Math.max(0, Math.round(segundos));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * O áudio da conversa tocando ali mesmo, como no WhatsApp: tocar e pausar,
 * barra para pular e o tempo. Só baixa quando a pessoa aperta o play
 * (`preload="none"`): uma conversa cheia de áudios não pesa ao abrir.
 *
 * `nossa` troca as cores, para o player combinar com a bolha da equipe.
 */
export function AudioDaMensagem({
  messageId,
  segundos,
  nossa,
}: {
  messageId: string;
  segundos: number | null;
  nossa: boolean;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [tocando, setTocando] = useState(false);
  const [atual, setAtual] = useState(0);
  const [duracao, setDuracao] = useState(segundos ?? 0);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    const elemento = audio.current;
    if (!elemento) return;
    const aoTempo = () => setAtual(elemento.currentTime);
    const aoDuracao = () => {
      if (Number.isFinite(elemento.duration) && elemento.duration > 0) setDuracao(elemento.duration);
    };
    const aoFim = () => {
      setTocando(false);
      setAtual(0);
    };
    elemento.addEventListener("timeupdate", aoTempo);
    elemento.addEventListener("loadedmetadata", aoDuracao);
    elemento.addEventListener("durationchange", aoDuracao);
    elemento.addEventListener("ended", aoFim);
    elemento.addEventListener("pause", () => setTocando(false));
    elemento.addEventListener("play", () => setTocando(true));
    return () => {
      elemento.removeEventListener("timeupdate", aoTempo);
      elemento.removeEventListener("loadedmetadata", aoDuracao);
      elemento.removeEventListener("durationchange", aoDuracao);
      elemento.removeEventListener("ended", aoFim);
    };
  }, []);

  const alterna = () => {
    const elemento = audio.current;
    if (!elemento) return;
    if (elemento.paused) {
      // Um áudio tocando de cada vez, como no WhatsApp.
      document.querySelectorAll("audio").forEach((outro) => outro !== elemento && outro.pause());
      elemento.play().catch(() => setFalhou(true));
    } else {
      elemento.pause();
    }
  };

  const pula = (valor: number) => {
    const elemento = audio.current;
    if (!elemento || !duracao) return;
    elemento.currentTime = valor;
    setAtual(valor);
  };

  const progresso = duracao ? Math.min(100, (atual / duracao) * 100) : 0;
  const trilho = nossa ? "bg-accent-contrast/30" : "bg-ink/15";
  const cheio = nossa ? "bg-accent-contrast" : "bg-accent";

  if (falhou) {
    return <p className="text-apoio opacity-80">Não deu para tocar este áudio. Ouça no WhatsApp.</p>;
  }

  return (
    <div className="flex w-[min(15rem,60vw)] items-center gap-2.5">
      <audio ref={audio} src={`/api/midia/${messageId}`} preload="none" onError={() => setFalhou(true)} />
      <Tooltip conteudo={tocando ? "Pausar" : "Ouvir o áudio"}>
        <button
          type="button"
          onClick={alterna}
          aria-label={tocando ? "Pausar o áudio" : "Ouvir o áudio"}
          className={`focus-ring inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 ${
            nossa ? "bg-accent-contrast text-accent" : "bg-accent text-accent-contrast"
          }`}
        >
          {tocando ? (
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
              <rect x="3.5" y="2.5" width="3" height="11" rx="1" />
              <rect x="9.5" y="2.5" width="3" height="11" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 16 16" className="ml-0.5 h-3.5 w-3.5" fill="currentColor" aria-hidden>
              <path d="M4 2.8v10.4a.8.8 0 0 0 1.2.7l8.4-5.2a.8.8 0 0 0 0-1.4L5.2 2.1A.8.8 0 0 0 4 2.8Z" />
            </svg>
          )}
        </button>
      </Tooltip>
      <div className="min-w-0 flex-1">
        <div className="relative h-4">
          <div className={`absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full ${trilho}`} />
          <div className={`absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full ${cheio}`} style={{ width: `${progresso}%` }} />
          <input
            type="range"
            min={0}
            max={duracao || 1}
            step={0.1}
            value={atual}
            onChange={(evento) => pula(Number(evento.target.value))}
            aria-label="Posição do áudio"
            className="absolute inset-0 h-4 w-full cursor-pointer opacity-0"
          />
        </div>
        <p className="mt-0.5 text-rotulo tabular-nums opacity-80">
          {tocando || atual > 0 ? minutos(atual) : minutos(duracao)}
        </p>
      </div>
    </div>
  );
}

/** Áudio que chegou antes de o painel guardar áudios: só existe no WhatsApp. */
export function AudioSemArquivo() {
  return (
    <Tooltip conteudo="Áudios que chegaram antes de 07/12/2026 não foram guardados. Ouça no WhatsApp do celular.">
      <span tabIndex={0} className="inline-flex items-center gap-1.5 opacity-80">
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <rect x="5.5" y="1.5" width="5" height="8.5" rx="2.5" />
          <path d="M3 7.5a5 5 0 0 0 10 0M8 12.5v2" strokeLinecap="round" />
        </svg>
        Áudio, ouça no WhatsApp
      </span>
    </Tooltip>
  );
}
