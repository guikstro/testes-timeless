"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, ApiRequestError } from "@/lib/api-client";

export interface SituacaoDoCrm {
  configurado: boolean;
  url: string | null;
  eventos: string[];
  ativo: boolean;
  segredo?: string;
  ultimoEnvioEm: string | null;
  ultimoStatus: number | null;
  ultimoErro: string | null;
}

type Resultado = { situacao?: SituacaoDoCrm; erro?: string };

async function tenta(caminho: string, init: RequestInit): Promise<Resultado> {
  try {
    const situacao = await apiFetch<SituacaoDoCrm>(caminho, init);
    revalidatePath("/ajustes/conexoes");
    return { situacao };
  } catch (erro) {
    if (erro instanceof ApiRequestError) return { erro: erro.body.message };
    return { erro: "Não foi possível falar com o servidor agora." };
  }
}

export async function salvarCrm(dados: { url: string; eventos: string[]; ativo: boolean; novoSegredo?: boolean }): Promise<Resultado> {
  return tenta("/integrations/crm", { method: "PUT", body: JSON.stringify(dados) });
}

export async function testarCrm(): Promise<Resultado> {
  return tenta("/integrations/crm/teste", { method: "POST" });
}

export async function removerCrm(): Promise<{ erro?: string }> {
  try {
    await apiFetch("/integrations/crm", { method: "DELETE" });
    revalidatePath("/ajustes/conexoes");
    return {};
  } catch (erro) {
    if (erro instanceof ApiRequestError) return { erro: erro.body.message };
    return { erro: "Não foi possível remover agora." };
  }
}
