import {
  ACESSORIOS,
  CORPO,
  COR_PADRAO_DA_MARCA,
  OLHOS,
  corValida,
  cores,
  desenhaSky,
  mistura,
} from "./desenho";

const BASE = {
  cor: "ceu",
  olhos: "atenta",
  acessorio: "nenhum",
  bochechas: false,
};

describe("desenho da Sky", () => {
  it("o corpo é a nuvem do protótipo: 16 linhas de 27 colunas", () => {
    expect(CORPO).toHaveLength(16);
    expect(CORPO.every((l) => l.length === 27 || l.length === 28)).toBe(true);
    // Sem pés nem bloco reto embaixo: a última linha é mais estreita que o meio.
    const largura = (l: string) => l.split("").filter((c) => c === "#").length;
    expect(largura(CORPO[15])).toBeLessThan(largura(CORPO[10]));
  });

  it("desenha um SVG com as partes que o CSS anima", () => {
    const svg = desenhaSky(BASE, COR_PADRAO_DA_MARCA);
    expect(svg.startsWith("<svg")).toBe(true);
    for (const classe of [
      "pulo",
      "sombra",
      "estrela",
      "sorriso",
      "boca",
      "aberto",
      "fechado",
    ]) {
      expect(svg).toContain(`class="${classe}"`);
    }
  });

  it("olhos que não piscam não levam o par aberto e fechado", () => {
    const svg = desenhaSky({ ...BASE, olhos: "feliz" }, COR_PADRAO_DA_MARCA);
    expect(OLHOS.feliz.pisca).toBeFalsy();
    expect(svg).not.toContain('class="fechado"');
  });

  it("a cor da marca pinta a Sky e o acessório marcado com A", () => {
    const marca = "#5b8cff";
    const svg = desenhaSky({ ...BASE, cor: "marca", acessorio: "fone" }, marca);
    expect(svg).toContain(cores(marca).marca.c);
    expect(svg).toContain(`fill="${marca}"`);
    expect(ACESSORIOS.fone.px.some(([, , cor]) => cor === "A")).toBe(true);
    expect(svg).not.toContain('fill="A"');
  });

  it("cada acessório muda o desenho", () => {
    const sem = desenhaSky(BASE, COR_PADRAO_DA_MARCA);
    for (const chave of Object.keys(ACESSORIOS).filter((k) => k !== "nenhum")) {
      expect(
        desenhaSky({ ...BASE, acessorio: chave }, COR_PADRAO_DA_MARCA),
      ).not.toBe(sem);
    }
  });

  it("bochechas só aparecem quando ligadas", () => {
    expect(desenhaSky(BASE, COR_PADRAO_DA_MARCA)).not.toContain("#ff8fa3");
    expect(
      desenhaSky({ ...BASE, bochechas: true }, COR_PADRAO_DA_MARCA),
    ).toContain("#ff8fa3");
  });

  it("peça desconhecida cai no padrão em vez de quebrar", () => {
    const svg = desenhaSky(
      {
        ...BASE,
        cor: "inventada",
        olhos: "inventados",
        acessorio: "inventado",
      },
      "nao-e-cor",
    );
    expect(svg).toContain(cores(COR_PADRAO_DA_MARCA).ceu.c);
  });

  it("valida a cor da marca e mistura cores", () => {
    expect(corValida("#ABCDEF")).toBe("#abcdef");
    expect(corValida("azul")).toBe(COR_PADRAO_DA_MARCA.toLowerCase());
    expect(corValida(null)).toBe(COR_PADRAO_DA_MARCA.toLowerCase());
    expect(mistura("#000000", "#ffffff", 0.5)).toBe("#808080");
  });
});
