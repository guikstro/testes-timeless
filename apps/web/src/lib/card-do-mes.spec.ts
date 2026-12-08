import { linhasDoCard, mesDoCard } from "./card-do-mes";

describe("mesDoCard", () => {
  it("sem pedido, é o mês anterior, fechado", () => {
    expect(mesDoCard(null, "2026-12-08")).toEqual({
      chave: "2026-11",
      de: "2026-11-01",
      ate: "2026-11-30",
      rotulo: "novembro de 2026",
      titulo: "Novembro de 2026",
    });
  });

  it("em janeiro, o anterior é dezembro do ano passado", () => {
    expect(mesDoCard(undefined, "2027-01-05").chave).toBe("2026-12");
  });

  it("o mês corrente vai até hoje", () => {
    const m = mesDoCard("2026-12", "2026-12-08");
    expect(m.ate).toBe("2026-12-08");
    expect(m.rotulo).toBe("dezembro, até o dia 8");
  });

  it("mês futuro ou inválido cai no anterior", () => {
    expect(mesDoCard("2027-03", "2026-12-08").chave).toBe("2026-11");
    expect(mesDoCard("abc", "2026-12-08").chave).toBe("2026-11");
  });

  it("fevereiro bissexto termina no dia 29", () => {
    expect(mesDoCard("2028-02", "2028-05-01").ate).toBe("2028-02-29");
  });
});

describe("linhasDoCard", () => {
  it("sem receita, a linha de vendas não aparece", () => {
    expect(linhasDoCard({ conversas: 1, clientes: 0, receitaCentavos: 0 })).toEqual([
      { numero: "1", texto: "contato novo" },
      { numero: "0", texto: "clientes" },
    ]);
  });

  it("com receita, em reais sem centavos", () => {
    const linhas = linhasDoCard({ conversas: 95, clientes: 21, receitaCentavos: 5_630_000 });
    expect(linhas[2].texto).toBe("em vendas");
    expect(linhas[2].numero.replace(/\s/g, " ")).toBe("R$ 56.300");
  });
});
