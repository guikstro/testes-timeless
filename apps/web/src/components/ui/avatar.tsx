/**
 * Foto de perfil redonda, ou a inicial do nome quando não há foto.
 * `<img>` simples: a imagem vem de /uploads da API, com cache longo.
 */
export function Avatar({ nome, url, tamanho = 32 }: { nome: string; url?: string | null; tamanho?: number }) {
  const inicial = nome.trim().charAt(0).toUpperCase() || "?";
  const estilo = { width: tamanho, height: tamanho, fontSize: Math.round(tamanho * 0.42) };
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" width={tamanho} height={tamanho} className="shrink-0 rounded-full object-cover ring-1 ring-line" style={estilo} />;
  }
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full bg-panel-soft font-semibold text-ink-soft ring-1 ring-line"
      style={estilo}
    >
      {inicial}
    </span>
  );
}
