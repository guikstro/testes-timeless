import { estiloValido, folhaDoEstilo } from "@/lib/estilos";

/**
 * Aplica o estilo da organização (Tech, Editorial ou Quente) na página inteira,
 * do mesmo jeito que a BrandStyle aplica a cor: uma folha que troca variáveis.
 * Vem do servidor, então não pisca ao carregar.
 */
export function EstiloStyle({ estilo }: { estilo: string | null }) {
  const folha = folhaDoEstilo(estiloValido(estilo));
  if (!folha) return null;
  // Só valores fixos de `lib/estilos.ts`; nada vem de texto livre.
  return <style data-estilo={estiloValido(estilo)} dangerouslySetInnerHTML={{ __html: folha }} />;
}
