"use server";

import { revalidatePath } from "next/cache";
import { apiFetch, ApiRequestError, rota } from "@/lib/api-client";
import { centavosDoTexto } from "@/lib/leads/acompanhamento";

export interface AcompanhamentoState {
  error?: string;
  /** Quando salvou, para a tela dizer "Salvo." e o próximo envio sumir com o aviso. */
  salvoEm?: number;
}

/**
 * Responsável, valor potencial e próxima ação, de uma vez. Campo vazio limpa:
 * é assim que se tira o responsável ou a próxima ação que já foi feita.
 */
export async function salvaAcompanhamento(
  leadId: string,
  _prevState: AcompanhamentoState,
  formData: FormData,
): Promise<AcompanhamentoState> {
  const valorPotencialCentavos = centavosDoTexto(String(formData.get("valorPotencial") ?? ""));
  if (valorPotencialCentavos === undefined) {
    return { error: "Valor potencial inválido. Escreva, por exemplo, 1.500,00." };
  }

  const texto = (campo: string) => String(formData.get(campo) ?? "").trim() || null;
  const corpo = {
    responsavelId: texto("responsavelId"),
    valorPotencialCentavos,
    proximaAcao: texto("proximaAcao"),
    proximaAcaoEm: texto("proximaAcaoEm"),
  };

  try {
    await apiFetch(rota`/leads/${leadId}`, { method: "PATCH", body: JSON.stringify(corpo) });
  } catch (error) {
    if (error instanceof ApiRequestError) return { error: error.body.message };
    return { error: "Não foi possível salvar o acompanhamento." };
  }

  revalidatePath(`/vendas/contato/${leadId}`);
  revalidatePath("/vendas");
  return { salvoEm: Date.now() };
}

export interface UpdateLeadState {
  error?: string;
}

export async function updateLead(
  leadId: string,
  _prevState: UpdateLeadState,
  formData: FormData,
): Promise<UpdateLeadState> {
  const status = String(formData.get("status") ?? "").trim();
  const revenueReais = String(formData.get("revenueReais") ?? "").trim();

  const body: { status?: string; revenueCents?: number } = {};
  if (status) body.status = status;
  if (revenueReais) {
    const parsed = Number(revenueReais.replace(",", "."));
    if (Number.isNaN(parsed) || parsed < 0) {
      return { error: "Valor de receita inválido." };
    }
    body.revenueCents = Math.round(parsed * 100);
  }

  if (!body.status && body.revenueCents === undefined) {
    return { error: "Escolha um novo status ou informe uma receita." };
  }

  try {
    await apiFetch(rota`/leads/${leadId}`, { method: "PATCH", body: JSON.stringify(body) });
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { error: error.body.message };
    }
    return { error: "Não foi possível salvar a correção." };
  }

  revalidatePath(`/vendas/contato/${leadId}`);
  revalidatePath("/vendas");
  return {};
}

export interface DisqualifyState {
  error?: string;
}

/**
 * Desqualificar e reativar ficam fora do formulário de status de propósito:
 * não é um degrau do funil, é uma saída lateral. Misturar os dois no mesmo
 * seletor sugeriria que desqualificar é "avançar" para algum lugar.
 */
export async function setDisqualified(
  leadId: string,
  disqualified: boolean,
  _prevState: DisqualifyState,
  formData: FormData,
): Promise<DisqualifyState> {
  const reason = String(formData.get("reason") ?? "").trim();

  try {
    await apiFetch(rota`/leads/${leadId}`, {
      method: "PATCH",
      body: JSON.stringify({ disqualified, ...(disqualified && reason ? { disqualifiedReason: reason } : {}) }),
    });
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { error: error.body.message };
    }
    return { error: disqualified ? "Não foi possível marcar como perdido." : "Não foi possível reativar." };
  }

  revalidatePath(`/vendas/contato/${leadId}`);
  revalidatePath("/vendas");
  return {};
}

export interface SendMessageState {
  error?: string;
  /** Sinaliza sucesso para o formulário limpar o campo — `{}` também é o estado inicial. */
  sentAt?: number;
}

export async function sendMessage(
  leadId: string,
  _prevState: SendMessageState,
  formData: FormData,
): Promise<SendMessageState> {
  const text = String(formData.get("text") ?? "").trim();
  if (!text) {
    return { error: "Escreva uma mensagem." };
  }

  try {
    await apiFetch(rota`/leads/${leadId}/messages`, { method: "POST", body: JSON.stringify({ text }) });
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return { error: error.body.message };
    }
    return { error: "Não foi possível enviar a mensagem." };
  }

  revalidatePath(`/vendas/contato/${leadId}`);
  revalidatePath("/vendas/conversas");
  return { sentAt: Date.now() };
}

export type MotivoForaDosNumeros = "NAO_E_LEAD" | "CONTATO_EXISTENTE" | "ARQUIVADO";

export interface ForaDosNumerosState {
  error?: string;
}

/**
 * Tira o contato de todos os números do painel, com o motivo, ou devolve
 * (`motivo` null). Não apaga nada: a conversa continua onde estava.
 */
export async function setForaDosNumeros(
  leadId: string,
  motivo: MotivoForaDosNumeros | null,
  // O estado anterior vem do useActionState e não muda nada aqui.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _prevState: ForaDosNumerosState,
): Promise<ForaDosNumerosState> {
  try {
    await apiFetch(rota`/leads/${leadId}`, { method: "PATCH", body: JSON.stringify({ foraDasMetricas: motivo }) });
  } catch (error) {
    if (error instanceof ApiRequestError) return { error: error.body.message };
    return { error: motivo ? "Não foi possível tirar o contato dos números." : "Não foi possível desfazer." };
  }

  revalidatePath(`/vendas/contato/${leadId}`);
  revalidatePath("/vendas");
  revalidatePath("/dashboard");
  return {};
}
