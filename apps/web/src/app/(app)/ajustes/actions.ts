"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, ApiRequestError, rota } from "@/lib/api-client";

export interface CreateRuleState {
  error?: string;
}

export async function createClassificationRule(
  _prevState: CreateRuleState,
  formData: FormData,
): Promise<CreateRuleState> {
  const targetStatus = String(formData.get("targetStatus") ?? "");
  const phrase = String(formData.get("phrase") ?? "").trim();

  const validTargets = ["QUALIFIED", "MEETING_SCHEDULED", "WON"];
  if (!phrase || !validTargets.includes(targetStatus)) {
    return { error: "Escolha o tipo de gatilho e informe a frase." };
  }

  try {
    await apiFetch("/classification-rules", {
      method: "POST",
      body: JSON.stringify({ targetStatus, phrase }),
    });
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { error: error.body.message };
    }
    return { error: "Não foi possível criar a regra." };
  }

  revalidatePath("/ajustes");
  return {};
}

export async function deleteClassificationRule(id: string): Promise<void> {
  await apiFetch(rota`/classification-rules/${id}`, { method: "DELETE" });
  revalidatePath("/ajustes");
}

export interface BrandState {
  error?: string;
  /** Momento do sucesso: serve de chave para a confirmação reaparecer a cada salvamento. */
  savedAt?: number;
}

export async function updateBrand(_prev: BrandState, formData: FormData): Promise<BrandState> {
  const logoUrl = String(formData.get("logoUrl") ?? "").trim();
  const brandColor = String(formData.get("brandColor") ?? "").trim();

  try {
    await apiFetch("/organizations/current", {
      method: "PATCH",
      body: JSON.stringify({ logoUrl, brandColor }),
    });
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { error: error.body.message };
    }
    return { error: "Não foi possível salvar a identidade." };
  }

  // O shell inteiro lê a marca da sessão, então revalida a raiz do app.
  revalidatePath("/", "layout");
  return { savedAt: Date.now() };
}

/** Estilo do painel (Tech, Editorial ou Quente). Vale para a conta inteira. */
export async function updateEstilo(estilo: string): Promise<{ error?: string }> {
  try {
    await apiFetch("/organizations/current", { method: "PATCH", body: JSON.stringify({ estilo }) });
  } catch (error) {
    return { error: error instanceof ApiRequestError ? error.body.message : "Não foi possível salvar o estilo." };
  }
  revalidatePath("/", "layout");
  return {};
}
