"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, ApiRequestError } from "@/lib/api-client";

/**
 * Pausar e ativar campanha do Google Ads. Quem pode, a conta e o vínculo são
 * conferidos na API: esconder o botão aqui é cortesia, não segurança.
 */
export async function mudarStatusDaCampanhaGoogle(
  externalId: string,
  desejado: "pausar" | "ativar",
): Promise<{ erro?: string; okEm?: number }> {
  try {
    await apiFetch(`/controle-do-google-ads/campanhas/${encodeURIComponent(externalId)}/${desejado}`, {
      method: "POST",
    });
  } catch (erro) {
    if (erro instanceof ApiRequestError) return { erro: erro.body.message };
    return { erro: "Não foi possível falar com o Google Ads agora." };
  }

  revalidatePath("/anuncios");
  return { okEm: Date.now() };
}
