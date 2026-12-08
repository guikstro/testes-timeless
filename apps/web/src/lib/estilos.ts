/**
 * Os três estilos do painel, feitos só de variáveis de CSS: nenhuma tela muda,
 * muda o papel (fundo, painel, linha, texto) e a fonte dos títulos. A cor da
 * marca continua vindo da organização, por cima de qualquer estilo.
 *
 * - Tech: o padrão, grafite e sem serifa.
 * - Editorial: preto e branco puros, serifa nos títulos, como revista.
 * - Quente: tons terrosos, papel creme no claro e café no escuro.
 */
export type Estilo = "tech" | "editorial" | "quente";

export const ESTILOS: { valor: Estilo; nome: string; descricao: string }[] = [
  { valor: "tech", nome: "Tech", descricao: "Grafite, títulos sem serifa. O padrão." },
  { valor: "editorial", nome: "Editorial", descricao: "Preto e branco, títulos com serifa." },
  { valor: "quente", nome: "Quente", descricao: "Tons terrosos, papel creme." },
];

export function estiloValido(valor: string | null | undefined): Estilo {
  return valor === "editorial" || valor === "quente" ? valor : "tech";
}

type Papeis = Record<"canvas" | "panel" | "panel-soft" | "line" | "ink" | "ink-soft" | "ink-mute" | "grade", string>;

/** Só os papéis que o estilo troca; o resto fica como no `globals.css`. */
const PAPEIS: Record<Exclude<Estilo, "tech">, { claro: Papeis; escuro: Papeis; titulos?: string }> = {
  editorial: {
    claro: {
      canvas: "250 250 250",
      panel: "255 255 255",
      "panel-soft": "243 243 243",
      line: "228 228 228",
      ink: "10 10 10",
      "ink-soft": "64 64 64",
      "ink-mute": "112 112 112",
      grade: "228 228 228",
    },
    escuro: {
      canvas: "8 8 8",
      panel: "16 16 16",
      "panel-soft": "24 24 24",
      line: "40 40 40",
      ink: "245 245 245",
      "ink-soft": "200 200 200",
      "ink-mute": "150 150 150",
      grade: "40 40 40",
    },
    titulos: "var(--font-serif)",
  },
  quente: {
    claro: {
      canvas: "250 246 240",
      panel: "255 252 247",
      "panel-soft": "244 237 227",
      line: "231 221 207",
      ink: "43 33 26",
      "ink-soft": "94 79 67",
      "ink-mute": "128 112 99",
      grade: "231 221 207",
    },
    escuro: {
      canvas: "23 19 16",
      panel: "32 27 23",
      "panel-soft": "42 36 31",
      line: "61 53 46",
      ink: "243 236 227",
      "ink-soft": "207 195 182",
      "ink-mute": "167 154 141",
      grade: "61 53 46",
    },
  },
};

function declaracoes(p: Papeis): string {
  return Object.entries(p)
    .map(([nome, valor]) => `--${nome}:${valor}`)
    .join(";");
}

/** As variáveis de um estilo num tema, para pôr em `style` (prévia) ou numa folha. */
export function variaveisDoEstilo(estilo: Estilo, escuro: boolean): Record<string, string> {
  if (estilo === "tech") return {};
  const e = PAPEIS[estilo];
  const vars: Record<string, string> = Object.fromEntries(
    Object.entries(escuro ? e.escuro : e.claro).map(([nome, valor]) => [`--${nome}`, valor]),
  );
  if (e.titulos) vars["--font-display"] = e.titulos;
  return vars;
}

/**
 * As cores do Tech para as miniaturas da escolha de estilo. Na página o Tech
 * vem do globals.css e não precisa disso, mas a miniatura do modo claro tem de
 * sair clara mesmo com o painel no escuro. Mesmos valores do globals.css.
 */
const TECH: { claro: Record<string, string>; escuro: Record<string, string> } = {
  claro: {
    "--canvas": "247 247 245",
    "--panel": "255 255 255",
    "--panel-soft": "241 241 238",
    "--line": "225 225 220",
    "--ink": "18 19 21",
    "--ink-soft": "72 75 80",
    "--ink-mute": "110 113 119",
    "--grade": "225 225 220",
  },
  escuro: {
    "--canvas": "13 14 15",
    "--panel": "21 22 24",
    "--panel-soft": "29 30 33",
    "--line": "45 47 51",
    "--ink": "238 239 241",
    "--ink-soft": "189 192 198",
    "--ink-mute": "154 158 166",
    "--grade": "45 47 51",
  },
};

/** As variáveis de um estilo num tema fixo, para as miniaturas: inclui o Tech. */
export function variaveisDaMiniatura(estilo: Estilo, escuro: boolean): Record<string, string> {
  if (estilo === "tech") return escuro ? TECH.escuro : TECH.claro;
  return variaveisDoEstilo(estilo, escuro);
}

/** A folha que aplica o estilo na página inteira, nos dois temas. Vazia no Tech. */
export function folhaDoEstilo(estilo: Estilo): string {
  if (estilo === "tech") return "";
  const e = PAPEIS[estilo];
  // `html:root` pesa mais que a classe que a next/font põe no <html> com a
  // fonte dos títulos; sem isso a serifa do Editorial perderia.
  const titulos = e.titulos ? `;--font-display:${e.titulos}` : "";
  return `html:root{${declaracoes(e.claro)}${titulos}}html.dark{${declaracoes(e.escuro)}}@media print{html.dark{${declaracoes(e.claro)}}}`;
}
