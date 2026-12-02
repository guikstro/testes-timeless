import { variacao } from "./numeros";

describe("variacao", () => {
  it("dá o percentual com sinal", () => {
    expect(variacao(30, 37)).toEqual({ texto: "−19% vs. período anterior", sentido: "desce" });
    expect(variacao(12, 10)).toEqual({ texto: "+20% vs. período anterior", sentido: "sobe" });
  });

  it("aceita outra referência", () => {
    expect(variacao(5, 10, "ontem")?.texto).toBe("−50% vs. ontem");
    expect(variacao(10, 10, "ontem")?.texto).toBe("Igual a ontem");
    expect(variacao(10, 10)?.texto).toBe("Igual ao período anterior");
  });

  it("sem base anterior não inventa percentual", () => {
    expect(variacao(8, 0)).toEqual({ texto: "Primeiro período com dados", sentido: "novo" });
    expect(variacao(0, 0)).toBeNull();
  });
});
