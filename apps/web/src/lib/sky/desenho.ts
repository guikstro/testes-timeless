/**
 * O desenho da Sky: uma nuvem em pixel que flutua (Fase 7B).
 *
 * Porte fiel de `desenhaSky` do protótipo aprovado (`docs/fase-7/inicio-sky.html`):
 * a mesma grade, os mesmos quatro tons, o contorno, o brilho de plástico e a
 * estrelinha. Devolve o SVG como texto, montado só com números e cores
 * conferidas aqui, para o componente pôr no lugar sem passar nada do usuário.
 */

/** Corpo: linhas 5 a 20 da grade, colunas 0 a 26. As linhas de cima ficam para chapéus e fone. */
export const CORPO = [
  ".........#####.............",
  ".......#########...........",
  "......###########..........",
  ".....#############.........",
  ".....#############..####...",
  ".###.#############.######..",
  ".#########################.",
  ".#########################.",
  ".#########################.",
  ".#########################.",
  "###########################",
  "###########################",
  ".#########################.",
  "..#######################..",
  "...#####################...",
  ".....#################.....",
];
const Y0 = 5;
const LARG = 27;
const ehCorpo = (x: number, y: number) => {
  const l = CORPO[y - Y0];
  return Boolean(l && l[x] === "#");
};

const HEX = /^#[0-9a-f]{6}$/i;
/** A cor da Timeless, quando a conta não escolheu a sua. */
export const COR_PADRAO_DA_MARCA = "#007D5E";

export function corValida(cor: string | null | undefined): string {
  return cor && HEX.test(cor)
    ? cor.toLowerCase()
    : COR_PADRAO_DA_MARCA.toLowerCase();
}

const hex = (h: string) =>
  [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mistura = (a: string, b: string, t: number) =>
  "#" +
  hex(a)
    .map((v, i) =>
      Math.round(v + (hex(b)[i] - v) * t)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

interface Tons {
  nome: string;
  c: string;
  l: string;
  d: string;
  m: string;
  contorno: string;
}
const tons = (nome: string, c: string, l: string, d: string): Tons => ({
  nome,
  c,
  l,
  d,
  m: mistura(c, d, 0.5),
  contorno: mistura(d, "#0b0d14", 0.6),
});

export type CorDaSky = "ceu" | "nuvem" | "aurora" | "sol" | "noite" | "marca";
export type OlhosDaSky = "atenta" | "feliz" | "piscadinha" | "focada" | "calma";
export type AcessorioDaSky =
  | "nenhum"
  | "fone"
  | "oculos"
  | "bone"
  | "gorro"
  | "cachecol"
  | "laco"
  | "coroa";

/** As cores, com a da marca do cliente montada a partir do `brandColor`. */
export function cores(marca: string): Record<CorDaSky, Tons> {
  const acc = corValida(marca);
  return {
    ceu: tons("Céu", "#8fbaff", "#d8e8ff", "#4f7fe0"),
    nuvem: tons("Nuvem", "#e9edf4", "#ffffff", "#9aa5b8"),
    aurora: tons("Aurora", "#59d1bb", "#c9fff3", "#22957f"),
    sol: tons("Pôr do sol", "#ffa77a", "#ffe0c6", "#d95f31"),
    noite: tons("Noite", "#8a80ff", "#d3ceff", "#5146cf"),
    marca: tons(
      "Sua marca",
      acc,
      mistura(acc, "#ffffff", 0.6),
      mistura(acc, "#000000", 0.35),
    ),
  };
}

export const NOMES_DAS_CORES: Record<CorDaSky, string> = {
  ceu: "Céu",
  nuvem: "Nuvem",
  marca: "Sua marca",
  aurora: "Aurora",
  noite: "Noite",
  sol: "Pôr do sol",
};

const OLHO = "#141620";
const BRILHO = "#ffffff";
type Px = [number, number];
type PxCor = [number, number, string];

const quadro = (x: number, y: number, w: number, h: number): Px[] => {
  const p: Px[] = [];
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) p.push([x + i, y + j]);
  return p;
};

/** Olhos: pixels escuros e pixels de brilho. Centro do rosto entre as colunas 13 e 14. */
export const OLHOS: Record<
  OlhosDaSky,
  { nome: string; escuro: Px[]; brilho: Px[]; pisca?: boolean }
> = {
  atenta: {
    nome: "Atenta",
    escuro: [...quadro(9, 12, 2, 3), ...quadro(16, 12, 2, 3)],
    brilho: [
      [10, 12],
      [17, 12],
    ],
    pisca: true,
  },
  feliz: {
    nome: "Feliz",
    escuro: [
      [8, 14],
      [9, 13],
      [10, 13],
      [11, 14],
      [15, 14],
      [16, 13],
      [17, 13],
      [18, 14],
    ],
    brilho: [],
  },
  piscadinha: {
    nome: "Piscadinha",
    escuro: [...quadro(9, 12, 2, 3), [15, 14], [16, 14], [17, 14], [18, 14]],
    brilho: [[10, 12]],
  },
  focada: {
    nome: "Focada",
    escuro: [
      [8, 12],
      [9, 13],
      [10, 13],
      [8, 14],
      [18, 12],
      [17, 13],
      [16, 13],
      [18, 14],
    ],
    brilho: [],
  },
  calma: {
    nome: "Calma",
    escuro: [
      [8, 14],
      [9, 14],
      [10, 14],
      [11, 14],
      [15, 14],
      [16, 14],
      [17, 14],
      [18, 14],
    ],
    brilho: [],
  },
};
const FECHADOS: Px[] = [
  [8, 14],
  [9, 14],
  [10, 14],
  [11, 14],
  [15, 14],
  [16, 14],
  [17, 14],
  [18, 14],
];

const linha = (y: number, x0: number, x1: number, cor: string): PxCor[] =>
  Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, y, cor]);
const ESC = "#262a33";
/** "A" é a cor da marca, trocada na hora de desenhar. */
const A = "A";
const pinta = (pontos: Px[], cor: string): PxCor[] =>
  pontos.map(([x, y]) => [x, y, cor]);

export const ACESSORIOS: Record<AcessorioDaSky, { nome: string; px: PxCor[] }> =
  {
    nenhum: { nome: "Nenhum", px: [] },
    fone: {
      nome: "Fone",
      px: [
        ...pinta(
          [
            [1, 10],
            [1, 11],
            [2, 9],
            [3, 8],
            [4, 7],
            [5, 6],
            [6, 5],
            [7, 5],
            [8, 4],
            [9, 4],
            ...linha(3, 10, 16, "").map(([x, y]) => [x, y] as Px),
            [17, 4],
            [18, 4],
            [19, 5],
            [20, 5],
            [21, 6],
            [22, 7],
            [23, 8],
            [24, 9],
            [25, 10],
            [25, 11],
          ],
          "#d7dbe3",
        ),
        ...pinta(quadro(0, 12, 1, 3), ESC),
        ...pinta(quadro(26, 12, 1, 3), ESC),
        ...pinta(quadro(1, 12, 1, 3), A),
        ...pinta(quadro(25, 12, 1, 3), A),
      ],
    },
    oculos: {
      nome: "Óculos",
      px: [
        ...linha(11, 8, 11, ESC),
        ...linha(15, 8, 11, ESC),
        [8, 12, ESC],
        [8, 13, ESC],
        [8, 14, ESC],
        [11, 12, ESC],
        [11, 13, ESC],
        [11, 14, ESC],
        ...linha(11, 15, 18, ESC),
        ...linha(15, 15, 18, ESC),
        [15, 12, ESC],
        [15, 13, ESC],
        [15, 14, ESC],
        [18, 12, ESC],
        [18, 13, ESC],
        [18, 14, ESC],
        [12, 12, ESC],
        [13, 12, ESC],
        [14, 12, ESC],
      ],
    },
    bone: {
      nome: "Boné",
      px: [
        ...linha(2, 9, 13, ESC),
        ...linha(3, 8, 14, ESC),
        ...linha(4, 8, 14, ESC),
        ...linha(4, 15, 18, A),
        [11, 3, A],
      ],
    },
    gorro: {
      nome: "Gorro",
      px: [
        [11, 0, "#ffffff"],
        [10, 1, "#ffffff"],
        [11, 1, "#ffffff"],
        [12, 1, "#ffffff"],
        ...linha(2, 10, 12, "#e5484d"),
        ...linha(3, 9, 13, "#e5484d"),
        ...linha(4, 8, 14, "#f3b0b2"),
        ...linha(5, 8, 14, "#f3b0b2"),
      ],
    },
    coroa: {
      nome: "Coroa",
      px: [
        [9, 2, "#f5c542"],
        [11, 2, "#f5c542"],
        [13, 2, "#f5c542"],
        ...linha(3, 9, 13, "#f5c542"),
        ...linha(4, 9, 13, "#d9a521"),
        [11, 4, "#e5484d"],
      ],
    },
    cachecol: {
      nome: "Cachecol",
      px: [
        ...linha(17, 1, 25, "").map(
          ([x, y]) => [x, y, x % 4 < 2 ? "#e5484d" : "#b8323a"] as PxCor,
        ),
        [19, 18, "#e5484d"],
        [20, 18, "#b8323a"],
        [19, 19, "#e5484d"],
        [20, 19, "#b8323a"],
        [19, 20, "#e5484d"],
        [20, 20, "#b8323a"],
      ],
    },
    laco: {
      nome: "Laço",
      px: [
        [19, 6, "#ff7eb6"],
        [24, 6, "#ff7eb6"],
        [19, 7, "#ff7eb6"],
        [20, 7, "#ff7eb6"],
        [21, 7, "#d9488f"],
        [22, 7, "#d9488f"],
        [23, 7, "#ff7eb6"],
        [24, 7, "#ff7eb6"],
        [19, 8, "#ff7eb6"],
        [24, 8, "#ff7eb6"],
      ],
    },
  };

export interface AparenciaDaSky {
  cor: string;
  olhos: string;
  acessorio: string;
  bochechas: boolean;
}

/**
 * O SVG da Sky. As classes (`pulo`, `sombra`, `estrela`, `aberto`, `fechado`,
 * `sorriso`, `boca`) são as que o CSS anima em `globals.css` (`.sky-mascote`).
 */
export function desenhaSky(c: AparenciaDaSky, corDaMarca: string): string {
  const acc = corValida(corDaMarca);
  const paleta = cores(acc);
  const cor = paleta[c.cor as CorDaSky] ?? paleta.ceu;
  const r = (x: number, y: number, f: string, extra = "") =>
    `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${f}"${extra}/>`;
  let contorno = "";
  let corpo = "";
  for (let y = Y0 - 1; y <= Y0 + CORPO.length; y++)
    for (let x = -1; x <= LARG; x++) {
      if (ehCorpo(x, y)) {
        const f = !ehCorpo(x, y - 1)
          ? cor.l
          : !ehCorpo(x, y + 1) || !ehCorpo(x + 1, y)
            ? cor.d
            : !ehCorpo(x, y + 2) || !ehCorpo(x + 2, y)
              ? cor.m
              : !ehCorpo(x, y - 2) || !ehCorpo(x - 1, y)
                ? mistura(cor.c, cor.l, 0.45)
                : cor.c;
        corpo += r(x, y, f);
      } else if (
        ehCorpo(x - 1, y) ||
        ehCorpo(x + 1, y) ||
        ehCorpo(x, y - 1) ||
        ehCorpo(x, y + 1)
      )
        contorno += r(x, y, cor.contorno);
    }
  // brilho de "plástico" na bolha grande
  corpo +=
    r(8, 7, "#ffffff", ' opacity=".9"') +
    r(7, 8, "#ffffff", ' opacity=".7"') +
    r(9, 6, "#ffffff", ' opacity=".55"');
  if (c.cor === "noite")
    corpo +=
      r(4, 12, "#ffffff", ' opacity=".8"') +
      r(22, 16, "#ffffff", ' opacity=".7"') +
      r(20, 11, "#ffffff", ' opacity=".6"');
  if (c.bochechas)
    corpo +=
      r(6, 16, "#ff8fa3") +
      r(7, 16, "#ff8fa3") +
      r(19, 16, "#ff8fa3") +
      r(20, 16, "#ff8fa3");
  const o = OLHOS[c.olhos as OlhosDaSky] ?? OLHOS.atenta;
  const abertos =
    o.escuro.map(([x, y]) => r(x, y, OLHO)).join("") +
    o.brilho.map(([x, y]) => r(x, y, BRILHO)).join("");
  const olhos = o.pisca
    ? `<g class="aberto">${abertos}</g><g class="fechado">${FECHADOS.map(([x, y]) => r(x, y, OLHO)).join("")}</g>`
    : abertos;
  const sorriso = `<g class="sorriso">${r(12, 16, OLHO)}${r(13, 17, OLHO)}${r(14, 16, OLHO)}</g>`;
  const boca = `<g class="boca">${r(12, 16, OLHO)}${r(13, 16, OLHO)}${r(14, 16, OLHO)}${r(12, 17, OLHO)}${r(13, 17, "#e5484d")}${r(14, 17, OLHO)}</g>`;
  const a = (ACESSORIOS[c.acessorio as AcessorioDaSky] ?? ACESSORIOS.nenhum).px
    .map(([x, y, f]) => r(x, y, f === A ? acc : f))
    .join("");
  const estrela = `<g class="estrela">${r(25, 2, "#fff4b8")}${r(24, 3, "#fff4b8")}${r(25, 3, "#ffffff")}${r(26, 3, "#fff4b8")}${r(25, 4, "#fff4b8")}</g>`;
  return `<svg viewBox="-1.5 -0.5 30 24.5" aria-hidden="true"><ellipse class="sombra" cx="13.5" cy="23.2" rx="8.5" ry=".8" fill="#000" opacity=".35"/>${estrela}<g class="pulo">${contorno}${corpo}${olhos}${sorriso}${boca}${a}</g></svg>`;
}
