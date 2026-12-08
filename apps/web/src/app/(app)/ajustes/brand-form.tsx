"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { coresDaImagem } from "@/lib/cores-do-logo";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { OrgLogo } from "@/components/ui/logo";
import { brandPalette } from "@/lib/brand";
import { BrandState, updateBrand } from "./actions";

const initialState: BrandState = {};

/**
 * Doze cores prontas, cobrindo a roda inteira.
 *
 * Todas escuras e saturadas o bastante para servirem de acento: um tom claro
 * demais desaparece sobre o marfim do tema claro, e um tom lavado não
 * consegue destacar nada. Quem quiser exatamente a cor da própria marca usa o
 * seletor ao lado; estas existem para quem não tem uma e não quer decidir.
 */
const PRESETS: { hex: string; nome: string }[] = [
  { hex: "#007D5E", nome: "Verde Timeless" },
  { hex: "#059669", nome: "Esmeralda" },
  { hex: "#0F766E", nome: "Verde-azulado" },
  { hex: "#0E7490", nome: "Ciano" },
  { hex: "#2563EB", nome: "Azul" },
  { hex: "#4F46E5", nome: "Índigo" },
  { hex: "#7C3AED", nome: "Roxo" },
  { hex: "#DB2777", nome: "Rosa" },
  { hex: "#BE123C", nome: "Carmim" },
  { hex: "#EA580C", nome: "Laranja" },
  { hex: "#B45309", nome: "Âmbar" },
  { hex: "#334155", nome: "Grafite" },
];

export function BrandForm({
  organizationName,
  logoUrl,
  brandColor,
}: {
  organizationName: string;
  logoUrl: string | null;
  brandColor: string | null;
}) {
  const [state, formAction, pending] = useActionState(updateBrand, initialState);
  // Estado local só para a prévia: mostrar o resultado antes de salvar evita
  // o ciclo "salva, vê feio, volta, corrige".
  const [url, setUrl] = useState(logoUrl ?? "");
  const [color, setColor] = useState(brandColor ?? "#007D5E");
  // A logo enviada no cartão de cima chega por aqui: sem isso, salvar a cor
  // mandaria o endereço antigo e desfaria o envio.
  useEffect(() => setUrl(logoUrl ?? ""), [logoUrl]);

  const preview = brandPalette(color);

  // A cor salva sozinha, como o estilo logo acima: antes o estilo salvava no
  // clique e a cor só com um botão, e quem trocava a cor saía sem salvar.
  // Espera um instante para o seletor de cor não salvar a cada arrasto.
  const form = useRef<HTMLFormElement>(null);
  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    const espera = setTimeout(() => form.current?.requestSubmit(), 600);
    return () => clearTimeout(espera);
  }, [color]);

  // As cores do próprio logo, sugeridas antes das prontas: é por elas que o
  // sistema fica com a cara do cliente. O logo enviado pelo sistema é lido
  // por uma rota deste domínio, porque o navegador não deixa ler os pixels de
  // uma imagem de outro endereço.
  const [doLogo, setDoLogo] = useState<string[]>([]);
  useEffect(() => {
    const endereco = url.trim();
    if (!endereco) {
      setDoLogo([]);
      return;
    }
    const enviadoPeloSistema = endereco === logoUrl && /\/uploads\/[\w.-]+$/.test(endereco);
    const imagem = new Image();
    imagem.crossOrigin = "anonymous";
    imagem.onload = () => setDoLogo(coresDaImagem(imagem) ?? []);
    imagem.onerror = () => setDoLogo([]);
    imagem.src = enviadoPeloSistema ? `/api/organizations/logo/arquivo?v=${encodeURIComponent(endereco)}` : endereco;
  }, [url, logoUrl]);

  return (
    <form ref={form} action={formAction} className="grid gap-6 sm:grid-cols-[1fr_auto]">
      <div className="flex flex-col gap-4">
        <Field
          label="Cor da marca"
          hint="Tinge botões, destaques, gráficos e o item ativo do menu. As primeiras cores saem do seu logo."
        >
          {(id) => (
            <div className="flex flex-wrap items-center gap-2">
              <input
                id={id}
                name="brandColor"
                type="color"
                value={color}
                onChange={(event) => setColor(event.target.value)}
                className="h-10 w-14 cursor-pointer rounded-xl border border-line bg-panel p-1 shadow-subtle"
              />
              {doLogo.length ? (
                <span className="flex items-center gap-2 border-r border-line pr-3">
                  <span className="text-apoio text-ink-mute">Do seu logo</span>
                  {doLogo.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setColor(hex)}
                      title={hex}
                      aria-label={`Usar a cor ${hex}, tirada do logo`}
                      aria-pressed={color.toLowerCase() === hex.toLowerCase()}
                      style={{ backgroundColor: hex }}
                      className="focus-ring h-8 w-8 rounded-full shadow-subtle transition-transform duration-200 ease-soft hover:scale-110 active:scale-95 aria-pressed:ring-2 aria-pressed:ring-ink aria-pressed:ring-offset-2"
                    />
                  ))}
                </span>
              ) : null}
              {PRESETS.map((preset) => (
                <button
                  key={preset.hex}
                  type="button"
                  onClick={() => setColor(preset.hex)}
                  title={preset.nome}
                  aria-label={`Usar a cor ${preset.nome}`}
                  aria-pressed={color.toLowerCase() === preset.hex.toLowerCase()}
                  style={{ backgroundColor: preset.hex }}
                  className="focus-ring h-7 w-7 rounded-lg shadow-subtle transition-transform duration-200 ease-soft hover:scale-110 active:scale-95 aria-pressed:ring-2 aria-pressed:ring-ink aria-pressed:ring-offset-2"
                />
              ))}
            </div>
          )}
        </Field>

        <p className="min-h-5 text-apoio" role="status">
          {pending ? (
            <span className="text-ink-mute">Salvando</span>
          ) : state.error ? (
            <span className="text-danger">{state.error}</span>
          ) : state.savedAt ? (
            <span key={state.savedAt} className="animate-fade-in text-success">
              Salvo
            </span>
          ) : null}
        </p>

        {/*
          A logo se envia no cartão de cima. O endereço de uma imagem já
          hospedada fica aqui, fechado, para quem precisa: dois jeitos abertos
          em seções diferentes confundiam qual valia.
        */}
        <details className="group rounded-xl border border-line/70 px-4 py-3">
          <summary className="focus-ring cursor-pointer list-none rounded text-apoio font-medium text-ink-soft hover:text-ink [&::-webkit-details-marker]:hidden">
            Avançado: usar o endereço de uma imagem como logo
          </summary>
          <div className="mt-3 flex flex-col gap-3">
            <Field label="Endereço da logo" hint="Precisa ser um endereço https. Deixe em branco para usar a inicial.">
              {(id) => (
                <Input
                  id={id}
                  name="logoUrl"
                  type="url"
                  inputMode="url"
                  placeholder="https://suaempresa.com/logo.png"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                />
              )}
            </Field>
            <div>
              <Button type="submit" size="sm" variant="secondary" loading={pending}>
                Salvar endereço
              </Button>
            </div>
          </div>
        </details>
      </div>

      {/* Prévia ao vivo, com as variáveis aplicadas só neste bloco. */}
      <div
        className="flex w-full flex-col items-center justify-center gap-3 rounded-2xl border border-line/70 bg-panel-soft p-6 sm:w-56"
        style={
          {
            "--brand": preview.base,
            "--brand-soft": preview.soft,
            "--brand-ink": preview.ink,
          } as React.CSSProperties
        }
      >
        <OrgLogo name={organizationName} logoUrl={url || null} className="h-12 w-12" />
        <p className="font-display text-corpo font-semibold text-ink">{organizationName}</p>
        <span className="rounded-full bg-brand-soft px-2.5 py-1 text-rotulo font-medium text-brand-ink">
          Item ativo
        </span>
        <span className="flex h-9 w-full items-center justify-center rounded-xl bg-brand text-apoio font-medium text-white shadow-subtle">
          Botão principal
        </span>
        <p className="text-rotulo text-ink-mute">Prévia</p>
      </div>
    </form>
  );
}
