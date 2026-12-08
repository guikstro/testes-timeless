"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, ApiRequestError } from "@/lib/api-client";

export interface EstadoDaIa {
  erro?: string;
  salvoEm?: number;
}

/** Liga ou desliga a IA desta conta e muda o limite de pedidos por dia. */
export async function salvarIa(_anterior: EstadoDaIa, formData: FormData): Promise<EstadoDaIa> {
  const limite = String(formData.get("limiteDiario") ?? "").trim();
  if (limite !== "" && !/^\d{1,5}$/.test(limite)) return { erro: "O limite precisa ser um número inteiro." };
  try {
    await apiFetch("/ia/ajustes", {
      method: "PATCH",
      body: JSON.stringify({
        ligada: formData.get("ligada") === "on",
        // Sem o campo na tela (cliente), o limite fica como está.
        ...(formData.has("limiteDiario") ? { limiteDiario: limite === "" ? null : Number(limite) } : {}),
      }),
    });
  } catch (error) {
    if (error instanceof ApiRequestError) return { erro: error.body.message };
    return { erro: "Não foi possível salvar." };
  }
  revalidatePath("/ajustes");
  return { salvoEm: Date.now() };
}
