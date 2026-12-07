import { intervaloPedido } from "./intervalo-pedido";

describe("intervaloPedido", () => {
  it("lê início e fim", () => expect(intervaloPedido("bytes=0-99", 1000)).toEqual({ inicio: 0, fim: 99 }));
  it("sem fim vai até o último byte", () => expect(intervaloPedido("bytes=500-", 1000)).toEqual({ inicio: 500, fim: 999 }));
  it("só o fim pega os últimos bytes", () => expect(intervaloPedido("bytes=-100", 1000)).toEqual({ inicio: 900, fim: 999 }));
  it("fim além do arquivo é cortado", () => expect(intervaloPedido("bytes=10-5000", 1000)).toEqual({ inicio: 10, fim: 999 }));
  it("sem pedido ou inválido devolve o arquivo inteiro", () => {
    expect(intervaloPedido(undefined, 1000)).toBeNull();
    expect(intervaloPedido("bytes=2000-", 1000)).toBeNull();
    expect(intervaloPedido("itens=0-1", 1000)).toBeNull();
  });
});
