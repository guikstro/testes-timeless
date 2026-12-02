import { estadosDe, localDe } from "./analise-de-cliques.service";

describe("estadosDe", () => {
  it("conta por sigla, só do Brasil, do maior para o menor", () => {
    expect(
      estadosDe([
        { estado: "CE", pais: "BR" },
        { estado: "ce", pais: "BR" },
        { estado: "SP", pais: "BR" },
        { estado: "FL", pais: "US" },
        { estado: null, pais: "BR" },
        { estado: "Ceará", pais: "BR" },
      ]),
    ).toEqual([
      { uf: "CE", total: 2 },
      { uf: "SP", total: 1 },
    ]);
  });
});

describe("localDe", () => {
  it("cidade e estado; fora do Brasil, com o país", () => {
    expect(localDe({ cidade: "Fortaleza", estado: "CE", pais: "BR" })).toBe("Fortaleza, CE");
    expect(localDe({ cidade: "Miami", estado: "FL", pais: "US" })).toBe("Miami, FL, US");
    expect(localDe({ cidade: null, estado: null, pais: null })).toBeNull();
  });
});
