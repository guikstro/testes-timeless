import { estadosDosLocais } from "./cidades";

describe("estadosDosLocais", () => {
  it("soma as cidades por estado e ignora o exterior", () => {
    expect(
      estadosDosLocais([
        { nome: "Fortaleza, CE", total: 5 },
        { nome: "Sobral, CE", total: 2 },
        { nome: "São Paulo, SP", total: 3 },
        { nome: "Miami, FL, US", total: 1 },
      ]),
    ).toEqual([
      { uf: "CE", total: 7 },
      { uf: "SP", total: 3 },
    ]);
  });
});
