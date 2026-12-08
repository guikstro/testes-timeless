"use client";

import { createContext, ReactNode, useContext } from "react";
import { nomeDaEtapa, Etapa } from "@/lib/etapas";
import type { Vocabulario } from "@/lib/vocabulario";

const Contexto = createContext<Vocabulario | null>(null);

/** Leva o vocabulário do cliente às telas de cliente sem passar de componente em componente. */
export function VocabularioProvider({ valor, children }: { valor: Vocabulario; children: ReactNode }) {
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

/** O nome da etapa no vocabulário do cliente, igual ao do Kanban. */
export function useNomeDaEtapa(): (etapa: Etapa) => string {
  const v = useContext(Contexto);
  return (etapa) => nomeDaEtapa(etapa, v);
}
