/**
 * Os tipos e os textos da IA que mais de uma tela usa. A IA roda na camada
 * grátis do Gemini: quando ela não responde, a tela continua com os números,
 * e a frase daqui diz o porquê sem jargão.
 */
export type MotivoDaIa = "sem_chave" | "desligada" | "cota_do_dia" | "cota_do_cliente" | "pausada" | "falha";

export interface ConsultaDaIa {
  titulo: string;
  periodo: { de: string; ate: string } | null;
  linhas: { rotulo: string; valor: string }[];
}

export interface SituacaoDaIa {
  configurada: boolean;
  ligada: boolean;
  modelo: string | null;
  pausadaAte: string | null;
  usadosHoje: number;
  limiteDoCliente: number;
  limitePadrao: number;
  limitePersonalizado: boolean;
  renovaEm: string;
}

export function textoDoMotivo(motivo: MotivoDaIa): string {
  switch (motivo) {
    case "sem_chave":
      return "A IA ainda não foi ligada no servidor.";
    case "desligada":
      return "A IA está desligada para esta conta em Ajustes.";
    case "cota_do_cliente":
      return "Esta conta usou os pedidos de IA de hoje. A cota volta amanhã.";
    case "cota_do_dia":
    case "pausada":
      return "A IA atingiu o limite gratuito de hoje. A cota volta amanhã.";
    default:
      return "A IA não respondeu agora. Tente de novo em instantes.";
  }
}

/** "02/12 a 08/12" a partir de AAAA-MM-DD. */
export function periodoCurto(p: { de: string; ate: string }): string {
  const dia = (iso: string) => iso.slice(8, 10) + "/" + iso.slice(5, 7);
  return p.de === p.ate ? dia(p.de) : `${dia(p.de)} a ${dia(p.ate)}`;
}
