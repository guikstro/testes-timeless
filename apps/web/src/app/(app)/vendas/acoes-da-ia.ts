"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, ApiRequestError, rota } from "@/lib/api-client";
import type { LeituraDaIa } from "@/lib/conversas/tipos";

const MOTIVO: Record<string, string> = {
  sem_chave: "A IA não está configurada no servidor.",
  desligada: "A IA está desligada para este cliente em Ajustes.",
  cota_do_dia: "A cota grátis da IA de hoje acabou. Ela volta amanhã.",
  cota_do_cliente: "O limite diário de IA deste cliente acabou. Ele volta amanhã.",
  pausada: "A IA está em pausa por alguns minutos. Tente de novo daqui a pouco.",
  falha: "A IA não respondeu agora. Tente de novo daqui a pouco.",
};

/** Ao abrir a conversa: a IA lê de novo só se chegou mensagem depois da última leitura. */
export async function lerConversa(leadId: string): Promise<{ leitura: LeituraDaIa | null; aviso: string | null }> {
  try {
    const resposta = await apiFetch<{ leitura: LeituraDaIa | null; indisponivel: string | null }>(rota`/leads/${leadId}/leitura`, {
      method: "POST",
    });
    return { leitura: resposta.leitura, aviso: resposta.indisponivel ? (MOTIVO[resposta.indisponivel] ?? null) : null };
  } catch {
    return { leitura: null, aviso: null };
  }
}

/** O botão do Kanban: a IA lê as conversas com mensagem nova e move os cards. */
export async function lerConversasPendentes(): Promise<{ texto: string; erro?: boolean }> {
  try {
    const r = await apiFetch<{ lidas: number; movidas: number; vendas: number; indisponivel?: string }>("/ia/leitura-das-conversas", {
      method: "POST",
    });
    revalidatePath("/vendas");
    if (r.indisponivel && r.lidas === 0) return { texto: MOTIVO[r.indisponivel] ?? MOTIVO.falha, erro: true };
    if (r.lidas === 0) return { texto: "Nenhuma conversa nova para ler." };
    const partes = [`${r.lidas} ${r.lidas === 1 ? "conversa lida" : "conversas lidas"}`];
    if (r.movidas) partes.push(`${r.movidas} ${r.movidas === 1 ? "card movido" : "cards movidos"}`);
    if (r.vendas) partes.push(`${r.vendas} ${r.vendas === 1 ? "venda para confirmar" : "vendas para confirmar"}`);
    return { texto: `${partes.join(", ")}.` };
  } catch (erro) {
    if (erro instanceof ApiRequestError) return { texto: erro.body.message, erro: true };
    return { texto: MOTIVO.falha, erro: true };
  }
}
