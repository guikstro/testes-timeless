/**
 * As peças da Sky e o que libera cada uma (Fase 7B).
 *
 * A Sky começa com a cor Céu, os olhos Atenta e sem acessório. As outras
 * peças não se escolhem: elas se ganham usando o painel. Este arquivo é a
 * tabela de `docs/FASE_7_PLANO.md` em código, e é a fonte da trava do
 * `PATCH /sky`: o web só desenha.
 */

export const PECAS = {
  cor: ["ceu", "nuvem", "marca", "aurora", "noite", "sol"],
  olhos: ["atenta", "feliz", "focada", "piscadinha", "calma"],
  acessorio: ["nenhum", "oculos", "bone", "gorro", "cachecol", "fone", "laco", "coroa"],
} as const;

export type CampoDaPeca = keyof typeof PECAS;

/** As que vêm com a Sky, sem meta. */
export const INICIAIS = new Set(["cor:ceu", "olhos:atenta", "acessorio:nenhum"]);

/**
 * Os números que as metas olham, calculados a partir dos dados da conta
 * (`sky.service.ts`). Cada um é uma contagem; os "sim ou não" são 0 ou 1.
 */
export interface Medidas {
  /** Dias diferentes em que alguém da conta abriu o painel. */
  diasDeUso: number;
  /** A maior sequência de dias seguidos com o painel aberto. */
  maiorSequencia: number;
  /** Abriu o painel em algum dezembro. */
  usouEmDezembro: number;
  /** Google Ads conectado (script ou campanha do Google com gasto). */
  googleAds: number;
  /** Contatos respondidos em até 15 minutos depois da primeira mensagem. */
  respondidosEm15Min: number;
  /** O maior número de conversas respondidas num mesmo dia. */
  maiorDiaDeRespostas: number;
  /** Pausas, ativações e mudanças de verba de anúncio feitas pelo painel. */
  ajustesDeCampanha: number;
  /** Retornos de contato marcados. */
  retornos: number;
  /** Ninguém esperando resposta agora, numa conta que já conversou. */
  filaZerada: number;
  /** Downloads do card do mês. */
  cardsDoMes: number;
  /** Links rastreáveis criados. */
  links: number;
  /** Conversas com a Sky por voz (registradas a partir da 7C). */
  conversasPorVoz: number;
  /** Alguém da equipe convidado. */
  convites: number;
  /** Contatos que viraram venda (etapa ganha). */
  vendas: number;
  /** Algum contato respondido em menos de 1 minuto. */
  respostaEmUmMinuto: number;
}

export interface Meta {
  /** A frase que aparece na gaveta. */
  meta: string;
  medida: keyof Medidas;
  total: number;
}

export const METAS: Record<string, Meta> = {
  "cor:nuvem": { meta: "Uma semana usando o painel", medida: "diasDeUso", total: 7 },
  "cor:marca": { meta: "Conectar o Google Ads", medida: "googleAds", total: 1 },
  "cor:aurora": { meta: "Responder 50 conversas em até 15 minutos", medida: "respondidosEm15Min", total: 50 },
  "cor:noite": { meta: "Abrir o painel em 20 dias diferentes", medida: "diasDeUso", total: 20 },
  "cor:sol": { meta: "Fechar a primeira venda pelo funil", medida: "vendas", total: 1 },
  "olhos:feliz": { meta: "Responder 10 conversas no mesmo dia", medida: "maiorDiaDeRespostas", total: 10 },
  "olhos:focada": { meta: "Pausar ou ajustar uma campanha pelo painel", medida: "ajustesDeCampanha", total: 1 },
  "olhos:piscadinha": { meta: "Marcar 5 retornos de contato", medida: "retornos", total: 5 },
  "olhos:calma": { meta: "Zerar a fila de quem espera resposta", medida: "filaZerada", total: 1 },
  "acessorio:oculos": { meta: "Baixar o card do mês", medida: "cardsDoMes", total: 1 },
  "acessorio:bone": { meta: "Criar 3 links rastreáveis", medida: "links", total: 3 },
  "acessorio:gorro": { meta: "Usar o painel em dezembro", medida: "usouEmDezembro", total: 1 },
  "acessorio:cachecol": { meta: "30 dias seguidos usando o painel", medida: "maiorSequencia", total: 30 },
  "acessorio:fone": { meta: "Conversar com a Sky por voz", medida: "conversasPorVoz", total: 1 },
  "acessorio:laco": { meta: "Convidar alguém da equipe", medida: "convites", total: 1 },
  "acessorio:coroa": { meta: "Chegar a 10 clientes fechados", medida: "vendas", total: 10 },
  "bochechas:sim": { meta: "Responder um contato em menos de 1 minuto", medida: "respostaEmUmMinuto", total: 1 },
};

/** Uma peça ganha fica "Nova" por uma semana. */
const DIAS_DE_NOVA = 7;

export interface Conquista {
  chave: string;
  meta: string;
  /** Quanto já foi feito, limitado ao total. */
  feito: number;
  total: number;
  liberada: boolean;
  /** Quando a peça foi ganha. Null enquanto trancada. */
  ganhaEm: string | null;
  nova: boolean;
}

/**
 * O progresso de cada peça. Uma peça ganha não volta a trancar: a fila de
 * espera pode crescer de novo, mas a Calma continua da Sky.
 */
export function calculaConquistas(
  medidas: Medidas,
  ganhas: Record<string, string>,
  agora: Date,
): { conquistas: Conquista[]; novasGanhas: Record<string, string> } {
  const novasGanhas: Record<string, string> = {};
  const conquistas = Object.entries(METAS).map(([chave, m]) => {
    const valor = Math.max(0, Math.floor(medidas[m.medida] ?? 0));
    const ganhaAntes = ganhas[chave] ?? null;
    const atingiu = valor >= m.total;
    if (atingiu && !ganhaAntes) novasGanhas[chave] = agora.toISOString();
    const ganhaEm = ganhaAntes ?? novasGanhas[chave] ?? null;
    const liberada = ganhaEm !== null;
    const nova = ganhaEm !== null && agora.getTime() - Date.parse(ganhaEm) < DIAS_DE_NOVA * 86_400_000;
    return {
      chave,
      meta: m.meta,
      feito: liberada ? m.total : Math.min(valor, m.total),
      total: m.total,
      liberada,
      ganhaEm,
      nova,
    };
  });
  return { conquistas, novasGanhas };
}

/** Dias diferentes, em ordem. */
export function diasDistintos(dias: string[]): string[] {
  return [...new Set(dias.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
}

/** A maior sequência de dias civis seguidos. */
export function maiorSequencia(dias: string[]): number {
  const lista = diasDistintos(dias);
  let maior = 0;
  let atual = 0;
  let anterior: number | null = null;
  for (const dia of lista) {
    const t = Date.parse(`${dia}T12:00:00Z`);
    atual = anterior !== null && Math.round((t - anterior) / 86_400_000) === 1 ? atual + 1 : 1;
    maior = Math.max(maior, atual);
    anterior = t;
  }
  return maior;
}

// ---------------------------------------------------------------------------
// Personalização
// ---------------------------------------------------------------------------

export const TONS = ["direta", "equilibrada", "detalhada"] as const;
export const GENEROS = ["feminina", "masculina", "nenhuma"] as const;

export interface Personalizacao {
  cor: string;
  olhos: string;
  acessorio: string;
  bochechas: boolean;
  nome: string;
  tom: (typeof TONS)[number];
  tratamento: string;
  movimento: boolean;
  /** Voz da 7C. Guardada já, usada quando o Fish Audio estiver ligado. */
  genero: (typeof GENEROS)[number];
  voz: string | null;
}

export const PADRAO: Personalizacao = {
  cor: "ceu",
  olhos: "atenta",
  acessorio: "nenhum",
  bochechas: false,
  nome: "Sky",
  tom: "direta",
  tratamento: "",
  movimento: true,
  genero: "feminina",
  voz: null,
};

export const LIMITE_DO_NOME = 16;
export const LIMITE_DO_TRATAMENTO = 40;

/** Texto curto, numa linha, sem caracteres de controle nem sinais de marcação. */
function textoLimpo(valor: unknown, limite: number): string | null {
  if (typeof valor !== "string") return null;
  return valor
    .replace(/[\u0000-\u001f\u007f<>{}`]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limite);
}

/** Uma peça pode ser usada: é inicial ou já foi ganha. */
export function pecaLiberada(chave: string, liberadas: Set<string>): boolean {
  return INICIAIS.has(chave) || liberadas.has(chave);
}

export class PecaTrancada extends Error {
  constructor(readonly chave: string) {
    super(`A peça ${chave} ainda não foi liberada.`);
  }
}

export class PersonalizacaoInvalida extends Error {}

/**
 * Junta o pedido com o que está salvo, conferindo cada campo. Peça trancada
 * é recusada (`PecaTrancada`), e não trocada em silêncio pela padrão: quem
 * pediu precisa saber que não valeu.
 */
export function aplicaPedido(
  atual: Personalizacao,
  pedido: Record<string, unknown>,
  liberadas: Set<string>,
): Personalizacao {
  const nova: Personalizacao = { ...atual };

  for (const campo of Object.keys(PECAS) as CampoDaPeca[]) {
    if (pedido[campo] === undefined) continue;
    const valor = pedido[campo];
    if (typeof valor !== "string" || !(PECAS[campo] as readonly string[]).includes(valor)) {
      throw new PersonalizacaoInvalida(`Valor desconhecido para ${campo}.`);
    }
    if (valor !== atual[campo] && !pecaLiberada(`${campo}:${valor}`, liberadas)) throw new PecaTrancada(`${campo}:${valor}`);
    nova[campo] = valor;
  }

  if (pedido.bochechas !== undefined) {
    if (typeof pedido.bochechas !== "boolean") throw new PersonalizacaoInvalida("Bochechas é sim ou não.");
    if (pedido.bochechas && !atual.bochechas && !pecaLiberada("bochechas:sim", liberadas)) throw new PecaTrancada("bochechas:sim");
    nova.bochechas = pedido.bochechas;
  }

  if (pedido.movimento !== undefined) {
    if (typeof pedido.movimento !== "boolean") throw new PersonalizacaoInvalida("Movimento é sim ou não.");
    nova.movimento = pedido.movimento;
  }

  if (pedido.nome !== undefined) {
    const nome = textoLimpo(pedido.nome, LIMITE_DO_NOME);
    if (nome === null) throw new PersonalizacaoInvalida("O nome precisa ser um texto.");
    nova.nome = nome || PADRAO.nome;
  }

  if (pedido.tratamento !== undefined) {
    const tratamento = textoLimpo(pedido.tratamento, LIMITE_DO_TRATAMENTO);
    if (tratamento === null) throw new PersonalizacaoInvalida("O tratamento precisa ser um texto.");
    nova.tratamento = tratamento;
  }

  if (pedido.tom !== undefined) {
    if (!(TONS as readonly unknown[]).includes(pedido.tom)) throw new PersonalizacaoInvalida("Jeito de responder desconhecido.");
    nova.tom = pedido.tom as Personalizacao["tom"];
  }

  if (pedido.genero !== undefined) {
    if (!(GENEROS as readonly unknown[]).includes(pedido.genero)) throw new PersonalizacaoInvalida("Voz desconhecida.");
    nova.genero = pedido.genero as Personalizacao["genero"];
  }

  if (pedido.voz !== undefined) {
    if (pedido.voz !== null && (typeof pedido.voz !== "string" || !/^[\w-]{1,64}$/.test(pedido.voz))) {
      throw new PersonalizacaoInvalida("Voz desconhecida.");
    }
    nova.voz = pedido.voz as string | null;
  }

  return nova;
}

/**
 * O que está salvo, lido com desconfiança: um campo estranho volta ao padrão,
 * e uma peça que não está mais liberada (não deveria acontecer, mas a coluna
 * é JSON) também.
 */
export function personalizacaoSalva(entrada: unknown, liberadas: Set<string>): Personalizacao {
  const salvo = entrada && typeof entrada === "object" ? (entrada as Record<string, unknown>) : {};
  const p: Personalizacao = { ...PADRAO };
  for (const campo of Object.keys(PECAS) as CampoDaPeca[]) {
    const v = salvo[campo];
    if (typeof v === "string" && (PECAS[campo] as readonly string[]).includes(v) && pecaLiberada(`${campo}:${v}`, liberadas)) {
      p[campo] = v;
    }
  }
  if (salvo.bochechas === true && pecaLiberada("bochechas:sim", liberadas)) p.bochechas = true;
  if (typeof salvo.movimento === "boolean") p.movimento = salvo.movimento;
  p.nome = textoLimpo(salvo.nome, LIMITE_DO_NOME) || PADRAO.nome;
  p.tratamento = textoLimpo(salvo.tratamento, LIMITE_DO_TRATAMENTO) ?? "";
  if ((TONS as readonly unknown[]).includes(salvo.tom)) p.tom = salvo.tom as Personalizacao["tom"];
  if ((GENEROS as readonly unknown[]).includes(salvo.genero)) p.genero = salvo.genero as Personalizacao["genero"];
  if (typeof salvo.voz === "string" && /^[\w-]{1,64}$/.test(salvo.voz)) p.voz = salvo.voz;
  return p;
}

/** O que fica na coluna `organizations.sky`. */
export interface SkyGuardada {
  personalizacao?: Partial<Personalizacao>;
  /** Peça → quando foi ganha (ISO). */
  ganhas?: Record<string, string>;
  /** Até quando a equipe já viu o aviso das peças ganhas. */
  avisosVistosEm?: string | null;
  /** Contadores do que só passou a ser registrado na Fase 7. */
  registros?: Partial<Record<Registro, number>>;
}

export const REGISTROS = ["cardsDoMes", "retornos", "conversasPorVoz"] as const;
export type Registro = (typeof REGISTROS)[number];

export function leSkyGuardada(entrada: unknown): Required<SkyGuardada> {
  const s = entrada && typeof entrada === "object" && !Array.isArray(entrada) ? (entrada as SkyGuardada) : {};
  const ganhas: Record<string, string> = {};
  for (const [k, v] of Object.entries(s.ganhas ?? {})) {
    if (METAS[k] && typeof v === "string" && !Number.isNaN(Date.parse(v))) ganhas[k] = v;
  }
  const registros: Partial<Record<Registro, number>> = {};
  for (const r of REGISTROS) {
    const v = s.registros?.[r];
    if (typeof v === "number" && Number.isFinite(v) && v > 0) registros[r] = Math.floor(v);
  }
  return {
    personalizacao: s.personalizacao && typeof s.personalizacao === "object" ? s.personalizacao : {},
    ganhas,
    avisosVistosEm: typeof s.avisosVistosEm === "string" ? s.avisosVistosEm : null,
    registros,
  };
}

/** A frase do aviso: "A Sky ganhou o Gorro". */
export const NOMES_DAS_PECAS: Record<string, { nome: string; artigo: "o" | "a" | "os" | "as" }> = {
  "cor:nuvem": { nome: "a cor Nuvem", artigo: "a" },
  "cor:marca": { nome: "a cor da sua marca", artigo: "a" },
  "cor:aurora": { nome: "a cor Aurora", artigo: "a" },
  "cor:noite": { nome: "a cor Noite", artigo: "a" },
  "cor:sol": { nome: "a cor Pôr do sol", artigo: "a" },
  "olhos:feliz": { nome: "os olhos Feliz", artigo: "os" },
  "olhos:focada": { nome: "os olhos Focada", artigo: "os" },
  "olhos:piscadinha": { nome: "a Piscadinha", artigo: "a" },
  "olhos:calma": { nome: "os olhos Calma", artigo: "os" },
  "acessorio:oculos": { nome: "os Óculos", artigo: "os" },
  "acessorio:bone": { nome: "o Boné", artigo: "o" },
  "acessorio:gorro": { nome: "o Gorro", artigo: "o" },
  "acessorio:cachecol": { nome: "o Cachecol", artigo: "o" },
  "acessorio:fone": { nome: "o Fone", artigo: "o" },
  "acessorio:laco": { nome: "o Laço", artigo: "o" },
  "acessorio:coroa": { nome: "a Coroa", artigo: "a" },
  "bochechas:sim": { nome: "as Bochechas", artigo: "as" },
};
