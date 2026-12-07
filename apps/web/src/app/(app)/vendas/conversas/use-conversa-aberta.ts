"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FichaDoLead, LeituraDaIa } from "@/lib/conversas/tipos";
import { lerConversa } from "../acoes-da-ia";

/**
 * A conversa aberta, na caixa de Conversas e na gaveta do Kanban: a ficha do
 * contato e a leitura da IA, que é pedida ao abrir e só gasta cota quando
 * chegou mensagem depois da última leitura.
 */
export function useConversaAberta(leadId: string | null) {
  const [ficha, setFicha] = useState<FichaDoLead | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [leitura, setLeitura] = useState<LeituraDaIa | null>(null);
  const [lendo, setLendo] = useState(false);
  const [avisoDaIa, setAvisoDaIa] = useState<string | null>(null);
  const atual = useRef<string | null>(null);

  const buscarFicha = useCallback(async (id: string, mostrarCarregando: boolean) => {
    if (mostrarCarregando) setCarregando(true);
    try {
      const resposta = await fetch(`/api/leads/${id}`, { cache: "no-store" });
      if (resposta.ok && atual.current === id) {
        const dados = (await resposta.json()) as FichaDoLead;
        setFicha(dados);
        if (dados.leituraDaIa) setLeitura(dados.leituraDaIa);
      }
    } catch {
      // O que está aberto continua legível.
    } finally {
      if (mostrarCarregando && atual.current === id) setCarregando(false);
    }
  }, []);

  const pedirLeitura = useCallback(async (id: string) => {
    setLendo(true);
    const { leitura: nova, aviso } = await lerConversa(id);
    if (atual.current !== id) return;
    if (nova) setLeitura(nova);
    setAvisoDaIa(aviso);
    setLendo(false);
    // A IA pode ter movido o card: a ficha volta com a etapa nova.
    if (nova) void buscarFicha(id, false);
  }, [buscarFicha]);

  useEffect(() => {
    atual.current = leadId;
    setLeitura(null);
    setAvisoDaIa(null);
    if (!leadId) {
      setFicha(null);
      return;
    }
    setFicha(null);
    void buscarFicha(leadId, true).then(() => pedirLeitura(leadId));
  }, [leadId, buscarFicha, pedirLeitura]);

  const recarregar = useCallback(() => {
    if (atual.current) void buscarFicha(atual.current, false);
  }, [buscarFicha]);

  const releComIa = useCallback(() => {
    if (atual.current) void pedirLeitura(atual.current);
  }, [pedirLeitura]);

  return { ficha, carregando, leitura, lendo, avisoDaIa, recarregar, releComIa };
}
