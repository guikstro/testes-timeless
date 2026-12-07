"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, ApiRequestError, rota } from "@/lib/api-client";

export async function marcarResolvido(id: string): Promise<{ erro?: string }> {
  try {
    await apiFetch(rota`/admin/erros/${id}/resolver`, { method: "POST" });
  } catch (error) {
    if (error instanceof ApiRequestError) return { erro: error.body.message };
    return { erro: "Não foi possível marcar." };
  }
  revalidatePath("/saude");
  return {};
}

export async function definirNumeroDosAvisos(organizationId: string | null): Promise<{ erro?: string }> {
  try {
    await apiFetch("/admin/avisos", { method: "PUT", body: JSON.stringify({ organizationId }) });
  } catch (error) {
    if (error instanceof ApiRequestError) return { erro: error.body.message };
    return { erro: "Não foi possível salvar." };
  }
  revalidatePath("/saude");
  return {};
}

export async function testarNumeroDosAvisos(telefone: string): Promise<{ erro?: string }> {
  try {
    await apiFetch("/admin/avisos/teste", { method: "POST", body: JSON.stringify({ telefone }) });
  } catch (error) {
    if (error instanceof ApiRequestError) return { erro: error.body.message };
    return { erro: "Não foi possível enviar o teste." };
  }
  return {};
}

export async function liberarWhatsappDosAvisos(organizationId: string, liberado: boolean): Promise<{ erro?: string }> {
  try {
    await apiFetch("/admin/avisos/liberacao", { method: "PUT", body: JSON.stringify({ organizationId, liberado }) });
  } catch (error) {
    if (error instanceof ApiRequestError) return { erro: error.body.message };
    return { erro: "Não foi possível salvar." };
  }
  revalidatePath("/saude");
  return {};
}
