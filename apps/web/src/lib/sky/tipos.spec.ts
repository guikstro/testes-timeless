import {
  exemploComTratamento,
  maisPertoDeLiberar,
  nomeDaPeca,
  pecaLivre,
  percentual,
  pergunteA,
  type ConquistaDaSky,
} from "./tipos";

const meta = (
  chave: string,
  feito: number,
  total: number,
  liberada = false,
): ConquistaDaSky => ({
  chave,
  meta: `Meta de ${chave}`,
  feito,
  total,
  liberada,
  ganhaEm: liberada ? "2026-12-08T12:00:00.000Z" : null,
  nova: false,
});

describe("progresso da coleção da Sky", () => {
  it("as peças iniciais estão sempre livres; as outras só quando a meta foi cumprida", () => {
    expect(pecaLivre("cor:ceu", null)).toBe(true);
    expect(pecaLivre("olhos:atenta", [])).toBe(true);
    expect(pecaLivre("acessorio:nenhum", [])).toBe(true);
    expect(pecaLivre("acessorio:oculos", null)).toBe(false);
    expect(
      pecaLivre("acessorio:oculos", [meta("acessorio:oculos", 0, 1)]),
    ).toBe(false);
    expect(
      pecaLivre("acessorio:oculos", [meta("acessorio:oculos", 1, 1, true)]),
    ).toBe(true);
  });

  it("mostra as três peças mais perto de liberar, sem as já liberadas", () => {
    const lista = [
      meta("cor:sol", 1, 10),
      meta("cor:noite", 9, 10),
      meta("olhos:feliz", 5, 10),
      meta("acessorio:coroa", 10, 10, true),
      meta("acessorio:fone", 3, 4),
    ];
    expect(maisPertoDeLiberar(lista).map((c) => c.chave)).toEqual([
      "cor:noite",
      "acessorio:fone",
      "olhos:feliz",
    ]);
  });

  it("no empate, a meta menor vem primeiro", () => {
    const lista = [meta("cor:sol", 5, 10), meta("cor:aurora", 1, 2)];
    expect(maisPertoDeLiberar(lista, 2)[0].chave).toBe("cor:aurora");
  });

  it("o percentual da barra fica entre 0 e 100", () => {
    expect(percentual(3, 4)).toBe(75);
    expect(percentual(12, 10)).toBe(100);
    expect(percentual(-1, 10)).toBe(0);
    expect(percentual(1, 0)).toBe(0);
  });

  it("nomes e frases usam o nome escolhido para a Sky", () => {
    expect(pergunteA("Nina")).toBe("Pergunte à Nina");
    expect(pergunteA("  ")).toBe("Pergunte à Sky");
    expect(nomeDaPeca("acessorio:oculos")).toBe("Óculos");
    expect(
      exemploComTratamento("direta", "Dr. Quezado").startsWith("Dr. Quezado, "),
    ).toBe(true);
  });
});
