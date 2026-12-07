export type Trilha = "TRAFEGO" | "SITE" | "INSTAGRAM";
export type TipoDoRegistro = "NOTA" | "ENTREGA" | "POST";
export type Situacao = "PRONTO" | "ANDAMENTO" | "AGUARDANDO_CLIENTE" | "AGENDADO" | "NO_AR";

export interface Registro {
  id: string;
  trilha: Trilha;
  tipo: TipoDoRegistro;
  titulo: string | null;
  texto: string;
  situacao: Situacao | null;
  link: string | null;
  /** AAAA-MM-DD */
  data: string;
}

export interface Acompanhamento {
  de: string;
  ate: string;
  registros: Registro[];
  aguardando: Registro[];
}

export const ROTULO_DA_TRILHA: Record<Trilha, string> = {
  TRAFEGO: "Tráfego",
  SITE: "Site",
  INSTAGRAM: "Instagram",
};

export const SITUACAO: Record<Situacao, { rotulo: string; tom: "success" | "info" | "warning" | "neutral" }> = {
  PRONTO: { rotulo: "Pronto", tom: "success" },
  NO_AR: { rotulo: "No ar", tom: "success" },
  ANDAMENTO: { rotulo: "Em andamento", tom: "info" },
  AGUARDANDO_CLIENTE: { rotulo: "Aguardando você", tom: "warning" },
  AGENDADO: { rotulo: "Agendado", tom: "neutral" },
};

/** As situações que cabem em cada tipo: entrega de site não fica "no ar" nem "agendada". */
export const SITUACOES_DO_TIPO: Record<Exclude<TipoDoRegistro, "NOTA">, Situacao[]> = {
  ENTREGA: ["PRONTO", "ANDAMENTO", "AGUARDANDO_CLIENTE"],
  POST: ["NO_AR", "AGENDADO", "AGUARDANDO_CLIENTE"],
};

/** 08/12 */
export function diaEMes(data: string): string {
  const [, mes, dia] = data.split("-");
  return `${dia}/${mes}`;
}

/** "quinta, 04/12" */
export function diaDaSemana(data: string): string {
  const nome = new Date(`${data}T12:00:00Z`)
    .toLocaleDateString("pt-BR", { weekday: "long", timeZone: "UTC" })
    .replace("-feira", "");
  return `${nome}, ${diaEMes(data)}`;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * A frase do topo: o que a equipe fez e o que os anúncios trouxeram. Só
 * entra o que aconteceu; nada de "0 posts".
 */
export function fraseDoPeriodo(
  periodo: string,
  registros: Registro[],
  contatos: number | null,
): { feito: string[]; contatos: string | null; inicio: string } {
  const posts = registros.filter(
    (r) => r.tipo === "POST" && (r.situacao === "NO_AR" || r.situacao === "PRONTO"),
  ).length;
  const entregas = registros.filter((r) => r.tipo === "ENTREGA" && r.situacao === "PRONTO").length;
  const feito = [
    posts ? `publicou ${plural(posts, "post", "posts")}` : null,
    entregas ? `entregou ${plural(entregas, "ajuste no site", "ajustes no site")}` : null,
  ].filter((parte): parte is string => Boolean(parte));
  return {
    inicio: periodo,
    feito,
    contatos: !contatos ? null : plural(contatos, "contato", "contatos"),
  };
}
