/**
 * A cota grátis do Gemini, dividida entre recursos e clientes.
 *
 * A camada grátis não cobra: quando a cota do projeto acaba, o Google recusa.
 * A conta daqui existe para que isso aconteça o mais tarde possível e na
 * ordem certa: o chat, que alguém está usando agora, é o último a parar; a
 * leitura do Início e a análise do relatório, que podem esperar até amanhã,
 * são as primeiras.
 *
 * O dia é o do Google: a cota zera à meia-noite do horário do Pacífico.
 */
export type RecursoDeIa = "chat" | "venda" | "kanban" | "origem" | "relatorio" | "inicio";

/** Que parte da cota do dia cada recurso pode alcançar. */
export const PARTE_DA_COTA: Record<RecursoDeIa, number> = {
  chat: 1,
  venda: 0.9,
  kanban: 0.8,
  origem: 0.7,
  relatorio: 0.6,
  inicio: 0.6,
};

export const PEDIDOS_POR_DIA_PADRAO = 200;
export const LIMITE_POR_CLIENTE_PADRAO = 60;

export interface ConfiguracaoDaCota {
  pedidosPorDia: number;
  limitePorCliente: number;
}

function inteiroPositivo(valor: string | undefined, padrao: number): number {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : padrao;
}

export function configuracaoDaCota(ambiente: NodeJS.ProcessEnv = process.env): ConfiguracaoDaCota {
  return {
    pedidosPorDia: inteiroPositivo(ambiente.IA_PEDIDOS_POR_DIA, PEDIDOS_POR_DIA_PADRAO),
    limitePorCliente: inteiroPositivo(ambiente.IA_LIMITE_POR_CLIENTE, LIMITE_POR_CLIENTE_PADRAO),
  };
}

export type MotivoDaRecusa = "cota_do_dia" | "cota_do_cliente";

/**
 * Se mais um pedido cabe. Devolve o motivo quando não cabe.
 *
 * @param usadosHoje pedidos de todos os clientes no dia do Google
 * @param usadosPeloCliente pedidos deste cliente no mesmo dia
 * @param limiteDoCliente o do cliente em Ajustes, ou nulo para o padrão
 */
export function cabeMaisUm(entrada: {
  recurso: RecursoDeIa;
  usadosHoje: number;
  usadosPeloCliente: number;
  limiteDoCliente: number | null;
  configuracao: ConfiguracaoDaCota;
}): MotivoDaRecusa | null {
  const teto = Math.floor(entrada.configuracao.pedidosPorDia * PARTE_DA_COTA[entrada.recurso]);
  if (entrada.usadosHoje >= teto) return "cota_do_dia";
  const doCliente = entrada.limiteDoCliente ?? entrada.configuracao.limitePorCliente;
  if (entrada.usadosPeloCliente >= doCliente) return "cota_do_cliente";
  return null;
}

/** Diferença, em minutos, entre o relógio de um fuso e o UTC num instante. */
function deslocamentoEmMinutos(instante: Date, fuso: string): number {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: fuso,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(instante)
      .map((p) => [p.type, p.value]),
  );
  const comoUtc = Date.UTC(+partes.year, +partes.month - 1, +partes.day, +partes.hour, +partes.minute);
  return Math.round((comoUtc - Math.floor(instante.getTime() / 60_000) * 60_000) / 60_000);
}

const FUSO_DO_GOOGLE = "America/Los_Angeles";

/** A meia-noite do Pacífico que começou o dia da cota em que `agora` está. */
export function inicioDoDiaDaCota(agora: Date): Date {
  const deslocamento = deslocamentoEmMinutos(agora, FUSO_DO_GOOGLE);
  const local = new Date(agora.getTime() + deslocamento * 60_000);
  local.setUTCHours(0, 0, 0, 0);
  const inicio = new Date(local.getTime() - deslocamento * 60_000);
  // Na troca de horário de verão o deslocamento da meia-noite é outro.
  const correcao = deslocamentoEmMinutos(inicio, FUSO_DO_GOOGLE) - deslocamento;
  return new Date(inicio.getTime() - correcao * 60_000);
}

/** A próxima meia-noite do Pacífico, quando a cota volta. */
export function fimDoDiaDaCota(agora: Date): Date {
  const amanha = new Date(inicioDoDiaDaCota(agora).getTime() + 26 * 3_600_000);
  return inicioDoDiaDaCota(amanha);
}
