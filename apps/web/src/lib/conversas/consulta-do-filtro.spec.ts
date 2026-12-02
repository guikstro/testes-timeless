import { consultaDoFiltro } from "./consulta-do-filtro";

const NOVEMBRO = { de: "2026-11-01", ate: "2026-11-30" };

describe("consultaDoFiltro", () => {
  it("Todas e Não lidas não dependem do período", () => {
    expect(consultaDoFiltro("all", NOVEMBRO)).toEqual({});
    expect(consultaDoFiltro("unread", NOVEMBRO)).toEqual({ status: "unread" });
  });

  it("Atrasadas fica no período escolhido", () => {
    expect(consultaDoFiltro("awaiting", NOVEMBRO)).toEqual({ status: "awaiting", de: "2026-11-01", ate: "2026-11-30" });
  });

  it("Mais antigas é tudo até a véspera do período, virando o mês e o ano", () => {
    expect(consultaDoFiltro("antigas", NOVEMBRO)).toEqual({ status: "awaiting", ate: "2026-10-31" });
    expect(consultaDoFiltro("antigas", { de: "2027-01-01", ate: "2027-01-05" })).toEqual({ status: "awaiting", ate: "2026-12-31" });
  });
});
