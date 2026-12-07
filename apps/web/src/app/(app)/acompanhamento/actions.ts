"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, ApiRequestError, rota } from "@/lib/api-client";
import type { Situacao, TipoDoRegistro, Trilha } from "./tipos";

export interface RegistroDoFormulario {
  trilha: Trilha;
  tipo: TipoDoRegistro;
  titulo: string;
  texto: string;
  situacao: Situacao | null;
  link: string;
  data: string;
}

function corpo(registro: RegistroDoFormulario) {
  return JSON.stringify({
    ...registro,
    titulo: registro.titulo.trim() || null,
    link: registro.link.trim() || null,
    situacao: registro.tipo === "NOTA" ? null : registro.situacao,
  });
}

async function chama(acao: () => Promise<unknown>, falha: string): Promise<{ erro?: string }> {
  try {
    await acao();
  } catch (error) {
    if (error instanceof ApiRequestError) return { erro: error.body.message };
    return { erro: falha };
  }
  revalidatePath("/acompanhamento");
  return {};
}

export async function salvarRegistro(id: string | null, registro: RegistroDoFormulario) {
  return chama(
    () =>
      id
        ? apiFetch(rota`/acompanhamento/${id}`, {
            method: "PATCH",
            body: corpo(registro),
          })
        : apiFetch("/acompanhamento", {
            method: "POST",
            body: corpo(registro),
          }),
    "Não foi possível salvar.",
  );
}

export async function removerRegistro(id: string) {
  return chama(() => apiFetch(rota`/acompanhamento/${id}`, { method: "DELETE" }), "Não foi possível remover.");
}
