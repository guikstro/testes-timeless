import { diasAte, juntaComIa, oQueFazer } from "./o-que-fazer";

const nada = { campanhas: [], esperandoMaisDeUmDia: 0, diasDeVerba: null };

describe("oQueFazer", () => {
  it("sem nada a apontar, não inventa aviso", () => {
    expect(oQueFazer(nada)).toEqual([]);
  });

  it("aponta quem espera há mais de um dia", () => {
    const [r] = oQueFazer({ ...nada, esperandoMaisDeUmDia: 3 });
    expect(r.texto).toBe("3 contatos esperam resposta há mais de 24 horas.");
    expect(r.acao?.href).toBe("/vendas/conversas");
  });

  it("campanha acima de R$ 150 sem conversa; a de maior gasto primeiro", () => {
    const [r] = oQueFazer({
      ...nada,
      campanhas: [
        { nome: "Busca", gastoCentavos: 16_000, conversas: 0 },
        { nome: "Reels", gastoCentavos: 30_000, conversas: 0 },
        { nome: "Bio", gastoCentavos: 90_000, conversas: 4 },
        { nome: "Pequena", gastoCentavos: 15_000, conversas: 0 },
      ],
    });
    expect(r.texto).toMatch(/^A campanha Reels gastou R\$\s?300 sem nenhuma conversa\. Mais 1 campanha na mesma situação\.$/);
  });

  it("verba abaixo de 5 dias", () => {
    expect(oQueFazer({ ...nada, diasDeVerba: 4 })[0].texto).toBe("A verba acaba em 4 dias no ritmo atual.");
    expect(oQueFazer({ ...nada, diasDeVerba: 0 })[0].texto).toBe("A verba acaba hoje no ritmo atual.");
    expect(oQueFazer({ ...nada, diasDeVerba: 5 })).toEqual([]);
  });

  it("no máximo três", () => {
    const r = oQueFazer({
      campanhas: [{ nome: "A", gastoCentavos: 20_000, conversas: 0 }],
      esperandoMaisDeUmDia: 1,
      diasDeVerba: 2,
    });
    expect(r.map((x) => x.chave)).toEqual(["espera", "campanha", "verba"]);
  });
});

describe("diasAte", () => {
  it("conta dias civis", () => {
    expect(diasAte("2026-12-06", new Date("2026-12-02T23:00:00"))).toBe(4);
    expect(diasAte(null, new Date())).toBeNull();
  });
});

describe("juntaComIa", () => {
  const espera = oQueFazer({ ...nada, esperandoMaisDeUmDia: 2 });

  it("regras primeiro; a IA completa sem repetir o assunto de uma regra", () => {
    const lista = juntaComIa(espera, [
      { texto: "Responda os contatos parados.", acao: "conversas" },
      { texto: "O custo por conversa subiu 40%.", acao: "campanhas" },
      { texto: "Novembro fechou com 3 vendas.", acao: "nenhuma" },
    ]);
    expect(lista.map((r) => r.chave)).toEqual(["espera", "ia-0", "ia-1"]);
    expect(lista[1]).toMatchObject({ daIa: true, acao: { href: "/anuncios" } });
    expect(lista[2].acao).toBeNull();
  });

  it("nunca passa de três e funciona sem a IA", () => {
    const muitos = Array.from({ length: 5 }, (_, i) => ({ texto: `Item ${i}.`, acao: "links" as const }));
    expect(juntaComIa([], muitos)).toHaveLength(3);
    expect(juntaComIa(espera, [])).toEqual(espera);
  });
});
