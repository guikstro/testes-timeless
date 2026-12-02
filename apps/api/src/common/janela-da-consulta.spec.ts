import { diasEntre, janelaDaConsulta } from "./janela-da-consulta";

describe("janelaDaConsulta", () => {
  const hoje = "2026-12-02";

  it("sem nada, são os últimos 30 dias contando hoje", () => {
    expect(janelaDaConsulta({}, hoje)).toEqual({ de: "2026-11-03", ate: "2026-12-02", dias: 30 });
  });

  it("days conta até hoje", () => {
    expect(janelaDaConsulta({ days: "7" }, hoje)).toEqual({ de: "2026-11-26", ate: "2026-12-02", dias: 7 });
    expect(janelaDaConsulta({ days: 1 }, hoje)).toEqual({ de: hoje, ate: hoje, dias: 1 });
  });

  it("de e ate mandam sobre days: mês anterior inteiro", () => {
    expect(janelaDaConsulta({ days: 7, de: "2026-11-01", ate: "2026-11-30" }, hoje)).toEqual({
      de: "2026-11-01",
      ate: "2026-11-30",
      dias: 30,
    });
  });

  it("o fim no futuro para em hoje (este mês)", () => {
    expect(janelaDaConsulta({ de: "2026-12-01", ate: "2026-12-31" }, hoje)).toEqual({ de: "2026-12-01", ate: hoje, dias: 2 });
  });

  it("datas invertidas ou inválidas voltam ao padrão", () => {
    expect(janelaDaConsulta({ de: "2026-12-01", ate: "2026-11-01" }, hoje).dias).toBe(30);
    expect(janelaDaConsulta({ de: "ontem", ate: "hoje" }, hoje).dias).toBe(30);
    expect(janelaDaConsulta({ days: "abc" }, hoje).dias).toBe(30);
  });

  it("período longo demais é cortado no teto, mantendo o fim", () => {
    const j = janelaDaConsulta({ de: "2020-01-01", ate: "2026-12-01" }, hoje);
    expect(j.ate).toBe("2026-12-01");
    expect(j.dias).toBe(366);
  });

  it("diasEntre conta as duas pontas", () => {
    expect(diasEntre("2026-11-01", "2026-11-30")).toBe(30);
    expect(diasEntre("2026-12-02", "2026-12-02")).toBe(1);
  });
});
