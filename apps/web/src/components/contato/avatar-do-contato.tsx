"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

/*
  Cor derivada do nome, estável entre recarregamentos: numa lista de iniciais
  parecidas, a mancha de cor é o que o olho usa para reencontrar alguém.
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

function iniciais(nome: string): string {
  const partes = nome.replace(/[^\p{L}\p{N} ]/gu, "").trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "?";
  const primeira = partes[0].charAt(0);
  const ultima = partes.length > 1 ? partes[partes.length - 1].charAt(0) : "";
  return (primeira + ultima).toUpperCase();
}

const TAMANHOS = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-[11px]",
  md: "h-10 w-10 text-apoio",
  lg: "h-14 w-14 text-corpo",
} as const;

/**
 * A foto de perfil do WhatsApp, ou as iniciais quando o contato não tem foto,
 * a esconde, ou o endereço já venceu. O servidor busca a foto em segundo plano;
 * até ela chegar, as iniciais seguram o lugar sem mudar o tamanho.
 */
export function AvatarDoContato({
  nome,
  fotoUrl,
  tamanho = "sm",
  className,
}: {
  nome: string;
  fotoUrl?: string | null;
  tamanho?: keyof typeof TAMANHOS;
  className?: string;
}) {
  const [falhou, setFalhou] = useState(false);
  const comFoto = Boolean(fotoUrl) && !falhou;

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold ring-1 ring-line/60",
        TAMANHOS[tamanho],
        comFoto ? "bg-panel-soft" : tomDoNome(nome),
        className,
      )}
      aria-hidden
    >
      {comFoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- endereço externo e temporário do WhatsApp
        <img
          src={fotoUrl!}
          alt=""
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => setFalhou(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        iniciais(nome)
      )}
    </span>
  );
}
