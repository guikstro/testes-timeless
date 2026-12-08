/**
 * O lembrete de retomar o contato: quando a pessoa parou de responder, a
 * equipe marca para voltar a falar num dia útil, no começo do expediente do
 * escritório. Nada é enviado ao contato: o lembrete só avisa a equipe.
 *
 * Guarda-se em `proximaAcao` e `proximaAcaoEm`, os campos que a ficha do
 * contato já usava para a próxima ação, para o Kanban e a ficha mostrarem o
 * mesmo lembrete sem coluna nova.
 */

export const PRAZOS_DE_RETORNO = ["amanha", "dois-dias", "semana"] as const;
export type PrazoDeRetorno = (typeof PRAZOS_DE_RETORNO)[number];

/** O texto da próxima ação quando a equipe não escreveu outra. */
export const TEXTO_DO_RETORNO = "Retomar o contato";

const DIAS_A_FRENTE: Record<PrazoDeRetorno, number> = { amanha: 1, "dois-dias": 2, semana: 7 };

/** O horário em que o escritório começa a atender. Sem expediente ligado, segunda a sexta às 9h. */
export interface ComecoDoExpediente {
  dias: number[];
  inicioMinutos: number;
  fuso: string;
}

export const EXPEDIENTE_PADRAO: Omit<ComecoDoExpediente, "fuso"> = { dias: [1, 2, 3, 4, 5], inicioMinutos: 540 };

function partesNoFuso(instante: Date, fuso: string) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instante);
  const valor = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value ?? 0);
  return {
    ano: valor("year"),
    mes: valor("month"),
    dia: valor("day"),
    hora: valor("hour") % 24,
    minuto: valor("minute"),
    segundo: valor("second"),
  };
}

/** O instante em que um relógio do fuso marca aquele dia e aqueles minutos. */
export function instanteNoFuso(ano: number, mes: number, dia: number, minutos: number, fuso: string): Date {
  const comoUtc = Date.UTC(ano, mes - 1, dia, Math.floor(minutos / 60), minutos % 60);
  // A diferença entre o relógio do fuso e o UTC naquele momento.
  const p = partesNoFuso(new Date(comoUtc), fuso);
  const lido = Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo);
  return new Date(comoUtc - (lido - comoUtc));
}

/**
 * O próximo começo de expediente depois do prazo: amanhã, em dois dias ou em
 * uma semana, pulando os dias em que o escritório não atende.
 */
export function horarioDoRetorno(agora: Date, prazo: PrazoDeRetorno, expediente: ComecoDoExpediente): Date {
  const hoje = partesNoFuso(agora, expediente.fuso);
  const dias = expediente.dias.length ? expediente.dias : EXPEDIENTE_PADRAO.dias;
  // Meio-dia em UTC: andar de dia em dia sem tropeçar em horário de verão.
  const cursor = new Date(Date.UTC(hoje.ano, hoje.mes - 1, hoje.dia, 12));
  cursor.setUTCDate(cursor.getUTCDate() + DIAS_A_FRENTE[prazo]);
  for (let i = 0; i < 7 && !dias.includes(cursor.getUTCDay()); i++) cursor.setUTCDate(cursor.getUTCDate() + 1);
  return instanteNoFuso(
    cursor.getUTCFullYear(),
    cursor.getUTCMonth() + 1,
    cursor.getUTCDate(),
    expediente.inicioMinutos,
    expediente.fuso,
  );
}

/**
 * Quando o lembrete vence. A ficha do contato guarda a próxima ação só com o
 * dia (meia-noite em UTC); essa vale no começo do expediente daquele dia, e
 * não às 21h da véspera, que é a meia-noite em UTC vista de Brasília.
 */
export function momentoDoRetorno(proximaAcaoEm: Date, expediente: ComecoDoExpediente): Date {
  const soODia =
    proximaAcaoEm.getUTCHours() === 0 && proximaAcaoEm.getUTCMinutes() === 0 && proximaAcaoEm.getUTCSeconds() === 0;
  if (!soODia) return proximaAcaoEm;
  return instanteNoFuso(
    proximaAcaoEm.getUTCFullYear(),
    proximaAcaoEm.getUTCMonth() + 1,
    proximaAcaoEm.getUTCDate(),
    expediente.inicioMinutos,
    expediente.fuso,
  );
}
