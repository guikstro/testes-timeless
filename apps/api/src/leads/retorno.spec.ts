import { horarioDoRetorno, momentoDoRetorno } from "./retorno";

const FORTALEZA = { dias: [1, 2, 3, 4, 5], inicioMinutos: 540, fuso: "America/Fortaleza" };

describe("horarioDoRetorno", () => {
  it("amanhã às 9h de Fortaleza (12h em UTC)", () => {
    // Terça, 08/12/2026, 15h em Fortaleza.
    const agora = new Date("2026-12-08T18:00:00Z");
    expect(horarioDoRetorno(agora, "amanha", FORTALEZA).toISOString()).toBe("2026-12-09T12:00:00.000Z");
  });

  it("pula o fim de semana", () => {
    // Sexta, 11/12/2026, 10h em Fortaleza: amanhã é sábado, vai para segunda.
    const agora = new Date("2026-12-11T13:00:00Z");
    expect(horarioDoRetorno(agora, "amanha", FORTALEZA).toISOString()).toBe("2026-12-14T12:00:00.000Z");
  });

  it("de noite, o dia ainda é o do fuso, não o do UTC", () => {
    // Terça, 08/12/2026, 22h em Fortaleza, que já é quarta em UTC.
    const agora = new Date("2026-12-09T01:00:00Z");
    expect(horarioDoRetorno(agora, "amanha", FORTALEZA).toISOString()).toBe("2026-12-09T12:00:00.000Z");
  });

  it("uma semana e o começo do expediente do escritório", () => {
    const agora = new Date("2026-12-08T18:00:00Z");
    const exp = { dias: [1, 2, 3, 4, 5, 6], inicioMinutos: 8 * 60 + 30, fuso: "America/Sao_Paulo" };
    expect(horarioDoRetorno(agora, "semana", exp).toISOString()).toBe("2026-12-15T11:30:00.000Z");
  });
});

describe("momentoDoRetorno", () => {
  it("a próxima ação só com o dia vale no começo do expediente daquele dia", () => {
    expect(momentoDoRetorno(new Date("2026-12-10T00:00:00Z"), FORTALEZA).toISOString()).toBe(
      "2026-12-10T12:00:00.000Z",
    );
  });

  it("com horário, vale o horário", () => {
    expect(momentoDoRetorno(new Date("2026-12-10T15:30:00Z"), FORTALEZA).toISOString()).toBe(
      "2026-12-10T15:30:00.000Z",
    );
  });
});
