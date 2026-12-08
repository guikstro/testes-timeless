import { reaisParaCentavos, simulaVerba, temBase } from "./simulador-de-verba";

const base = { gastoCentavos: 100_000, conversas: 50, vendas: 10, receitaCentavos: 500_000 };

describe("simulaVerba", () => {
  it("aplica as taxas do período à nova verba", () => {
    expect(simulaVerba(base, 200_000)).toEqual({
      conversas: 100,
      vendas: 20,
      receitaCentavos: 1_000_000,
      custoPorConversaCentavos: 2_000,
    });
  });

  it("arredonda para baixo, para não inflar", () => {
    expect(simulaVerba(base, 3_999)?.conversas).toBe(1);
  });

  it("sem venda no período, não estima venda nem receita", () => {
    expect(simulaVerba({ ...base, vendas: 0, receitaCentavos: 0 }, 200_000)).toMatchObject({
      conversas: 100,
      vendas: null,
      receitaCentavos: null,
    });
  });

  it("sem gasto ou sem conversa, não há base", () => {
    expect(temBase({ ...base, gastoCentavos: 0 })).toBe(false);
    expect(simulaVerba({ ...base, conversas: 0 }, 100_000)).toBeNull();
    expect(simulaVerba(base, 0)).toBeNull();
  });
});

describe("reaisParaCentavos", () => {
  it("lê o jeito brasileiro de escrever", () => {
    expect(reaisParaCentavos("1.500")).toBe(150_000);
    expect(reaisParaCentavos("R$ 1.500,50")).toBe(150_050);
    expect(reaisParaCentavos("")).toBeNull();
  });
});
