import {
  ACESSORIOS,
  NOMES_DAS_CORES,
  OLHOS,
  type AcessorioDaSky,
  type CorDaSky,
  type OlhosDaSky,
} from "./desenho";

/** O que `GET /sky` devolve: a Sky da conta, igual para a equipe inteira. */
export interface PersonalizacaoDaSky {
  cor: CorDaSky;
  olhos: OlhosDaSky;
  acessorio: AcessorioDaSky;
  bochechas: boolean;
  nome: string;
  tom: "direta" | "equilibrada" | "detalhada";
  tratamento: string;
  movimento: boolean;
  genero: "feminina" | "masculina" | "nenhuma";
  voz: string | null;
}

export interface SkyDaConta {
  personalizacao: PersonalizacaoDaSky;
  avisos: { chave: string; frase: string }[];
}

/** Uma peça e o caminho até ela (`GET /sky/conquistas`). */
export interface ConquistaDaSky {
  chave: string;
  meta: string;
  feito: number;
  total: number;
  liberada: boolean;
  ganhaEm: string | null;
  nova: boolean;
}

export interface ConquistasDaSky {
  conquistas: ConquistaDaSky[];
  liberadas: number;
  total: number;
}

export const PADRAO_DA_SKY: PersonalizacaoDaSky = {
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

/** As peças que vêm com a Sky. */
export const INICIAIS = new Set([
  "cor:ceu",
  "olhos:atenta",
  "acessorio:nenhum",
]);

/** A ordem das opções na gaveta, como no protótipo. */
export const ORDEM = {
  cor: ["ceu", "nuvem", "aurora", "sol", "noite", "marca"] as CorDaSky[],
  olhos: ["atenta", "feliz", "piscadinha", "focada", "calma"] as OlhosDaSky[],
  acessorio: [
    "nenhum",
    "fone",
    "oculos",
    "bone",
    "gorro",
    "cachecol",
    "laco",
    "coroa",
  ] as AcessorioDaSky[],
};

export const ROTULO_DO_TOM: Record<PersonalizacaoDaSky["tom"], string> = {
  direta: "Responde direto ao ponto",
  equilibrada: "Responde com o porquê",
  detalhada: "Explica o raciocínio inteiro",
};

/** Como a Sky responderia, para quem escolhe o jeito ver a diferença. */
export const EXEMPLO_DO_TOM: Record<PersonalizacaoDaSky["tom"], string> = {
  direta:
    "A campanha de pesquisa gastou R$ 207 e trouxe 1 conversa. Vale pausar e passar a verba para a que mais rende.",
  equilibrada:
    "A campanha de pesquisa gastou R$ 207 e trouxe 1 conversa, contra 3 da outra com menos verba. Vale pausar esta e reforçar a que rende.",
  detalhada:
    "Nos últimos 30 dias, a campanha de pesquisa gastou R$ 207 para 8 cliques e 1 conversa. A outra trouxe 3 conversas a R$ 41 cada. A perda está entre o clique e a conversa: a página pode não estar convencendo. Sugestão: pausar por uma semana e reforçar a que rende.",
};

export function exemploComTratamento(
  tom: PersonalizacaoDaSky["tom"],
  tratamento: string,
): string {
  const ex = EXEMPLO_DO_TOM[tom];
  return tratamento
    ? `${tratamento}, ${ex.charAt(0).toLowerCase()}${ex.slice(1)}`
    : ex;
}

/** O nome de cada peça, para a lista "As mais perto de liberar". */
export function nomeDaPeca(chave: string): string {
  const [campo, k] = chave.split(":");
  if (campo === "bochechas") return "Bochechas";
  if (campo === "cor") return NOMES_DAS_CORES[k as CorDaSky] ?? k;
  if (campo === "olhos") return OLHOS[k as OlhosDaSky]?.nome ?? k;
  if (campo === "acessorio") return ACESSORIOS[k as AcessorioDaSky]?.nome ?? k;
  return k ?? chave;
}

/** Uma peça pode ser usada: é inicial ou já foi ganha. Sem a lista (ainda carregando), só as iniciais. */
export function pecaLivre(
  chave: string,
  conquistas: ConquistaDaSky[] | null,
): boolean {
  if (INICIAIS.has(chave)) return true;
  return Boolean(conquistas?.find((c) => c.chave === chave)?.liberada);
}

/** As peças trancadas mais perto de sair, da mais adiantada para a menos. */
export function maisPertoDeLiberar(
  conquistas: ConquistaDaSky[],
  quantas = 3,
): ConquistaDaSky[] {
  return conquistas
    .filter((c) => !c.liberada)
    .sort((a, b) => b.feito / b.total - a.feito / a.total || a.total - b.total)
    .slice(0, quantas);
}

/** Percentual inteiro, de 0 a 100. */
export function percentual(feito: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((feito / total) * 100)));
}

/** "Pergunte à Sky", com o nome que a conta deu. */
export function pergunteA(nome: string | null | undefined): string {
  return `Pergunte à ${nome?.trim() || "Sky"}`;
}
