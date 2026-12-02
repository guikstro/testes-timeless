import { BrandStyle } from "@/components/brand-style";
import { EstiloStyle } from "@/components/estilo-style";
import { Marca } from "@/components/marca";

/**
 * O canto de cima das telas de entrada: a marca do cliente quando a pessoa
 * chega por um convite ou pelo link do cliente, e a da Timeless nos demais
 * casos. Com a marca do cliente, a cor e o estilo dele valem na tela toda.
 */
export function CabecalhoDaMarca({
  marca,
}: {
  marca?: { nome: string; logoUrl: string | null; brandColor: string | null; estilo: string | null } | null;
}) {
  if (!marca) {
    return (
      <p className="flex items-center gap-2.5 text-apoio font-medium text-ink-mute">
        <Marca tamanho={16} className="shrink-0 text-accent" />
        Timeless
      </p>
    );
  }
  return (
    <>
      <BrandStyle brandColor={marca.brandColor} />
      <EstiloStyle estilo={marca.estilo} />
      <p className="flex items-center gap-2.5 text-corpo font-medium text-ink">
        {marca.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={marca.logoUrl} alt="" className="h-7 w-auto max-w-[8rem] object-contain" />
        ) : null}
        {marca.nome}
      </p>
    </>
  );
}
