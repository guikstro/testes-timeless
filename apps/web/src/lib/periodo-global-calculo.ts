/**
 * O período global do painel, sem dependência de servidor (testável).
 *
 * Vale em todas as abas: Resumo, Meu painel, Relatório, Funil, Links,
 * Campanhas, Verba e Conversas. Fica no endereço (para um link copiado abrir
 * igual) e num cookie (para a próxima aba abrir no mesmo período).
 */

export type ChaveDoPeriodo = "hoje" | "7" | "30" | "90" | "mes" | "mes-anterior" | "personalizado";

export const OPCOES_DO_PERIODO: { chave: Exclude<ChaveDoPeriodo, "personalizado">; rotulo: string }[] = [
  { chave: "hoje", rotulo: "Hoje" },
  { chave: "7", rotulo: "7 dias" },
  { chave: "30", rotulo: "30 dias" },
  { chave: "90", rotulo: "90 dias" },
  { chave: "mes", rotulo: "Este mês" },
  { chave: "mes-anterior", rotulo: "Mês anterior" },
];

export interface PeriodoGlobal {
  chave: ChaveDoPeriodo;
  de: string;
  ate: string;
  dias: number;
  /** "Últimos 30 dias", "Novembro de 2026", "01/11 a 15/11". */
  rotulo: string;
  /** `de=…&ate=…`, pronto para a consulta da API. */
  consulta: string;
  /** O que vai no cookie: a chave, ou `de_ate` no personalizado. */
  valorDoCookie: string;
}

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function somaDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function diasEntre(de: string, ate: string): number {
  return Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000) + 1;
}

function ultimoDiaDoMes(ano: number, mes: number): string {
  return new Date(Date.UTC(ano, mes, 0, 12)).toISOString().slice(0, 10);
}

function curto(dia: string): string {
  const [, m, d] = dia.split("-");
  return `${d}/${m}`;
}

function valido(dia: unknown): dia is string {
  if (typeof dia !== "string" || !DIA.test(dia)) return false;
  // Ida e volta: 31/02 vira 03/03 no Date, e aqui isso é recusado.
  const d = new Date(`${dia}T12:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === dia;
}

function monta(chave: ChaveDoPeriodo, de: string, ate: string, rotulo: string): PeriodoGlobal {
  return {
    chave,
    de,
    ate,
    dias: diasEntre(de, ate),
    rotulo,
    consulta: `de=${de}&ate=${ate}`,
    valorDoCookie: chave === "personalizado" ? `${de}_${ate}` : chave,
  };
}

/** O período de uma chave, com hoje no fuso de Brasília. */
export function periodoDaChave(chave: Exclude<ChaveDoPeriodo, "personalizado">, hoje: string): PeriodoGlobal {
  const [ano, mes] = hoje.split("-").map(Number);
  switch (chave) {
    case "hoje":
      return monta("hoje", hoje, hoje, "Hoje");
    case "7":
    case "30":
    case "90": {
      const n = Number(chave);
      return monta(chave, somaDias(hoje, -(n - 1)), hoje, `Últimos ${n} dias`);
    }
    case "mes":
      return monta("mes", `${hoje.slice(0, 7)}-01`, hoje, `Este mês (${MESES[mes - 1]})`);
    case "mes-anterior": {
      const a = mes === 1 ? ano - 1 : ano;
      const m = mes === 1 ? 12 : mes - 1;
      const de = `${a}-${String(m).padStart(2, "0")}-01`;
      const nome = MESES[m - 1];
      return monta("mes-anterior", de, ultimoDiaDoMes(a, m), `${nome[0].toUpperCase()}${nome.slice(1)} de ${a}`);
    }
  }
}

function personalizado(de: string, ate: string, hoje: string): PeriodoGlobal | null {
  if (!valido(de) || !valido(ate) || de > ate) return null;
  const fim = ate > hoje ? hoje : ate;
  if (de > fim) return null;
  // Um intervalo que coincide com uma chave volta a ser ela, para o botão certo acender.
  for (const opcao of OPCOES_DO_PERIODO) {
    const p = periodoDaChave(opcao.chave, hoje);
    if (p.de === de && (p.ate === fim || (opcao.chave === "mes-anterior" && p.ate === ate))) return p;
  }
  return monta("personalizado", de, fim, `${curto(de)} a ${curto(fim)}`);
}

const LEGADO_DIAS: Record<string, Exclude<ChaveDoPeriodo, "personalizado">> = { "1": "hoje", "7": "7", "30": "30", "90": "90" };

/**
 * Qual período vale. Ordem: `de`/`ate` no endereço, `periodo` no endereço,
 * `days` antigo no endereço, o cookie, e por fim os últimos 30 dias.
 */
export function resolvePeriodo(
  params: { periodo?: string; de?: string; ate?: string; days?: string },
  cookie: string | undefined,
  hoje: string,
): PeriodoGlobal {
  if (params.de && params.ate) {
    const p = personalizado(params.de, params.ate, hoje);
    if (p) return p;
  }
  const daChave = (valor: string | undefined) => {
    const opcao = OPCOES_DO_PERIODO.find((o) => o.chave === valor);
    return opcao ? periodoDaChave(opcao.chave, hoje) : null;
  };
  const doEndereco = daChave(params.periodo) ?? (params.days && LEGADO_DIAS[params.days] ? periodoDaChave(LEGADO_DIAS[params.days], hoje) : null);
  if (doEndereco) return doEndereco;

  if (cookie) {
    const guardado = daChave(cookie) ?? (LEGADO_DIAS[cookie] ? periodoDaChave(LEGADO_DIAS[cookie], hoje) : null);
    if (guardado) return guardado;
    const [de, ate] = cookie.split("_");
    const p = de && ate ? personalizado(de, ate, hoje) : null;
    if (p) return p;
  }
  return periodoDaChave("30", hoje);
}

/** Parâmetros de endereço para um período (o que os links de troca usam). */
export function parametrosDoPeriodo(p: Pick<PeriodoGlobal, "chave" | "de" | "ate">): Record<string, string> {
  return p.chave === "personalizado" ? { de: p.de, ate: p.ate } : { periodo: p.chave };
}

/**
 * O período dentro de uma frase: "novos clientes {nos últimos 30 dias}",
 * "{em novembro}", "{de 10/11 a 20/11}".
 */
export function periodoNaFrase(p: Pick<PeriodoGlobal, "chave" | "de" | "ate" | "dias">): string {
  switch (p.chave) {
    case "hoje":
      return "hoje";
    case "mes":
      return "neste mês";
    case "mes-anterior":
      return `em ${MESES[Number(p.de.slice(5, 7)) - 1]}`;
    case "personalizado":
      return p.de === p.ate ? `em ${curto(p.de)}` : `de ${curto(p.de)} a ${curto(p.ate)}`;
    default:
      return `nos últimos ${p.dias} dias`;
  }
}
