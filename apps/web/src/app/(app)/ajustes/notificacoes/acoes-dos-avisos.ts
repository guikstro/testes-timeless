"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, ApiRequestError } from "@/lib/api-client";

export type TipoDeAviso =
  "contato_novo" | "esperando" | "retorno" | "reuniao" | "venda_provavel" | "venda" | "whatsapp_caiu";

export interface Destinatario {
  id?: string;
  nome: string;
  email: string | null;
  whatsapp: string | null;
  eventos: TipoDeAviso[];
  esperaMinutos: number;
  ativo: boolean;
}

export interface SituacaoDosAvisos {
  destinatarios: (Destinatario & { id: string })[];
  historico: {
    id: string;
    canal: "EMAIL" | "WHATSAPP";
    tipo: string;
    situacao: "PENDENTE" | "ENVIADO" | "FALHOU";
    erro: string | null;
    createdAt: string;
    enviadoEm: string | null;
    enviarEm: string;
    destinatario: { nome: string } | null;
  }[];
  whatsappPronto: boolean;
  whatsappLiberado: boolean;
  emailPronto: boolean;
  limite: number;
}

function erroDe(erro: unknown): string {
  if (erro instanceof ApiRequestError) return erro.body.message;
  return "Não foi possível falar com o servidor agora.";
}

export async function salvarAvisos(
  destinatarios: Destinatario[],
): Promise<{ situacao?: SituacaoDosAvisos; erro?: string }> {
  try {
    const situacao = await apiFetch<SituacaoDosAvisos>("/avisos", {
      method: "PUT",
      body: JSON.stringify({
        destinatarios: destinatarios.map(({ nome, email, whatsapp, eventos, esperaMinutos, ativo }) => ({
          nome,
          email: email || null,
          whatsapp: whatsapp || null,
          eventos,
          esperaMinutos,
          ativo,
        })),
      }),
    });
    revalidatePath("/ajustes/notificacoes");
    return { situacao };
  } catch (erro) {
    return { erro: erroDe(erro) };
  }
}

export async function testarAviso(
  id: string,
): Promise<{ resultado?: { canal: "EMAIL" | "WHATSAPP"; ok: boolean; erro?: string }[]; erro?: string }> {
  try {
    const resultado = await apiFetch<{ canal: "EMAIL" | "WHATSAPP"; ok: boolean; erro?: string }[]>(
      `/avisos/${id}/teste`,
      { method: "POST" },
    );
    revalidatePath("/ajustes/notificacoes");
    return { resultado };
  } catch (erro) {
    return { erro: erroDe(erro) };
  }
}
