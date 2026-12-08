import type { Vocabulario } from "./vocabulario";

export type Etapa = "NEW" | "IN_PROGRESS" | "QUALIFIED" | "MEETING_SCHEDULED" | "WON";

const primeiraMaiuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/**
 * O nome de cada etapa do funil, o mesmo no Kanban, na conversa, nos filtros e
 * nos Links. Agendamento e fechamento seguem o vocabulário do negócio
 * ("Consulta marcada", "Contrato"); sem vocabulário, vale o neutro.
 *
 * `plural` serve aos títulos das colunas do Kanban: é a mesma palavra, só no
 * plural ("Qualificado" e "Qualificados").
 */
export function nomeDaEtapa(etapa: Etapa, v?: Vocabulario | null, plural = false): string {
  switch (etapa) {
    case "NEW":
      return plural ? "Novos" : "Novo";
    case "IN_PROGRESS":
      return "Em atendimento";
    case "QUALIFIED":
      return plural ? "Qualificados" : "Qualificado";
    case "MEETING_SCHEDULED":
      if (v) return plural ? v.agendados : primeiraMaiuscula(v.agendado);
      return plural ? "Agendamentos" : "Agendamento";
    case "WON":
      if (v) return plural ? v.fechados : primeiraMaiuscula(v.fechado);
      return plural ? "Vendas" : "Venda";
  }
}
