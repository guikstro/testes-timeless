"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";

const ACEITOS = ["image/png", "image/jpeg", "image/webp"];
/** Lado da foto gravada. Duas vezes o maior tamanho exibido, para telas de alta densidade. */
const LADO = 256;

/**
 * Corta o centro em quadrado e reduz para 256 px em WebP, no navegador.
 * Uma foto de celular de 4 MB vira uns 20 KB antes de sair do aparelho.
 * O círculo é só na exibição: o arquivo é quadrado.
 */
export async function recortaEComprime(arquivo: File): Promise<string> {
  const url = URL.createObjectURL(arquivo);
  try {
    const imagem = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("imagem"));
      img.src = url;
    });
    const lado = Math.min(imagem.naturalWidth, imagem.naturalHeight);
    const x = (imagem.naturalWidth - lado) / 2;
    const y = (imagem.naturalHeight - lado) / 2;
    const tela = document.createElement("canvas");
    tela.width = LADO;
    tela.height = LADO;
    const ctx = tela.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(imagem, x, y, lado, lado, 0, 0, LADO, LADO);
    return tela.toDataURL("image/webp", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function FotoDePerfil({ nome, url }: { nome: string; url: string | null }) {
  const router = useRouter();
  const campo = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);

  async function escolher(arquivo: File) {
    setErro(null);
    if (!ACEITOS.includes(arquivo.type)) {
      setErro("Use uma imagem PNG, JPEG ou WebP.");
      return;
    }
    setEnviando(true);
    try {
      const dataUrl = await recortaEComprime(arquivo);
      setPrevia(dataUrl);
      const resposta = await fetch("/api/conta/foto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ arquivo: dataUrl }),
      });
      if (!resposta.ok) {
        const corpo = await resposta.json().catch(() => null);
        setErro(corpo?.message ?? "Não foi possível enviar a foto.");
        setPrevia(null);
        return;
      }
      router.refresh();
    } catch {
      setErro("Não foi possível ler a imagem.");
      setPrevia(null);
    } finally {
      setEnviando(false);
      if (campo.current) campo.current.value = "";
    }
  }

  async function remover() {
    setErro(null);
    setEnviando(true);
    try {
      await fetch("/api/conta/foto", { method: "DELETE" });
      setPrevia(null);
      router.refresh();
    } finally {
      setEnviando(false);
    }
  }

  const atual = previa ?? url;

  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar nome={nome} url={atual} tamanho={64} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => campo.current?.click()}
            disabled={enviando}
            className="focus-ring inline-flex h-9 items-center rounded-full border border-line bg-panel px-3.5 text-corpo font-medium text-ink shadow-subtle transition-all duration-200 ease-soft hover:shadow-card active:scale-95 disabled:opacity-50"
          >
            {enviando ? "Enviando..." : atual ? "Trocar foto" : "Enviar foto"}
          </button>
          {atual ? (
            <button
              type="button"
              onClick={() => void remover()}
              disabled={enviando}
              className="focus-ring inline-flex h-9 items-center rounded-full px-3 text-corpo font-medium text-ink-mute transition-colors hover:text-ink disabled:opacity-50"
            >
              Remover
            </button>
          ) : null}
        </div>
        <p className="mt-1.5 text-rotulo text-ink-mute">O centro da imagem vira um círculo. PNG, JPEG ou WebP.</p>
        {erro ? (
          <p role="alert" className="mt-1.5 text-rotulo text-danger">
            {erro}
          </p>
        ) : null}
      </div>
      <input
        ref={campo}
        type="file"
        accept={ACEITOS.join(",")}
        className="sr-only"
        aria-label="Escolher foto de perfil"
        onChange={(evento) => {
          const arquivo = evento.target.files?.[0];
          if (arquivo) void escolher(arquivo);
        }}
      />
    </div>
  );
}
