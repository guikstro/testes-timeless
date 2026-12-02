import { numerosDaSemana, semanas, somaDias, variacaoPercentual } from "./numeros-da-semana";

describe("números da semana na visão multi-cliente", () => {
  it("as duas semanas têm 7 dias cada, coladas, terminando hoje", () => {
    expect(semanas("2026-12-02")).toEqual({
      atual: { de: "2026-11-26", ate: "2026-12-02" },
      anterior: { de: "2026-11-19", ate: "2026-11-25" },
    });
  });

  it("troca de mês e de ano sem perder dia", () => {
    expect(semanas("2027-01-03")).toEqual({
      atual: { de: "2026-12-28", ate: "2027-01-03" },
      anterior: { de: "2026-12-21", ate: "2026-12-27" },
    });
    expect(somaDias("2028-03-01", -1)).toBe("2028-02-29");
  });

  it("variação: alta, queda e igual", () => {
    expect(variacaoPercentual(12, 10)).toBe(20);
    expect(variacaoPercentual(8, 10)).toBe(-20);
    expect(variacaoPercentual(10, 10)).toBe(0);
  });

  it("variação: zero na semana anterior não vira porcentagem", () => {
    expect(variacaoPercentual(5, 0)).toBeNull();
    expect(variacaoPercentual(0, 0)).toBeNull();
  });

  it("variação: zero nesta semana é queda de 100%", () => {
    expect(variacaoPercentual(0, 7)).toBe(-100);
  });

  it("cliente sem nada (período vazio, sem origem, sem gasto)", () => {
    expect(numerosDaSemana({ conversas: 0, custoPorConversaCentavos: null }, { conversas: 0 })).toEqual({
      conversas: 0,
      variacaoConversas: null,
      custoPorConversaCentavos: null,
    });
  });

  it("repassa o custo por conversa da camada única sem recalcular", () => {
    expect(numerosDaSemana({ conversas: 4, custoPorConversaCentavos: 2500 }, { conversas: 2 })).toEqual({
      conversas: 4,
      variacaoConversas: 100,
      custoPorConversaCentavos: 2500,
    });
  });
});
