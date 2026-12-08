import type { Metricas } from "@/lib/metricas";
import {
  custoAcumulado,
  diferenca,
  fatiasDeOrigem,
  linhasDoFunil,
  montaCartoes,
  montaJornada,
  tomDa,
} from "./inicio-novo";

const metricas = (m: Partial<Metricas> = {}): Metricas => ({
  periodo: { de: "2026-11-09", ate: "2026-12-08" },
  cliquesNoAnuncio: null,
  cliquesNoLink: 15,
  chegouAoWhatsApp: 4,
  conversas: 15,
  conversasDeAnuncio: 4,
  conversasDeLink: 4,
  conversasRastreadas: 4,
  conversasDiretas: 11,
  foraDasMetricas: 0,
  clientes: 0,
  clientesDeAnuncio: 0,
  vendasConfirmadas: 0,
  receitaConfirmadaCentavos: 0,
  vendasAConfirmar: 0,
  investidoCentavos: 81_800,
  investidoPorPlataforma: { META: 0, GOOGLE: 81_800 },
  custoPorConversaCentavos: 20_450,
  custoPorClienteCentavos: null,
  conversasSegundoAMeta: null,
  ...m,
});

describe("jornada do Início", () => {
  it("usa os cliques reais quando a plataforma não manda cliques", () => {
    const j = montaJornada(metricas());
    expect(j.estacoes.map((e) => e.valor)).toEqual([81_800, 15, 4, 0]);
    expect(j.estacoes[1].rotulo).toBe("cliques reais");
  });

  it("marca a maior perda entre o clique e a conversa", () => {
    expect(montaJornada(metricas()).perda).toEqual({ de: 1, quantos: 11 });
  });

  it("marca a perda entre a conversa e o cliente quando ela é a maior", () => {
    const j = montaJornada(
      metricas({
        cliquesNoAnuncio: 12,
        conversasDeAnuncio: 10,
        clientesDeAnuncio: 1,
      }),
    );
    expect(j.estacoes[1].rotulo).toBe("cliques no anúncio");
    expect(j.perda).toEqual({ de: 2, quantos: 9 });
  });

  it("sem gente andando, não há perda nem partícula", () => {
    const j = montaJornada(
      metricas({ cliquesNoLink: 0, conversasDeAnuncio: 0 }),
    );
    expect(j.perda).toBeNull();
    expect(j.particulas.total).toBe(0);
  });

  it("as partículas seguem a proporção e param em 24", () => {
    const j = montaJornada(
      metricas({
        cliquesNoLink: 240,
        conversasDeAnuncio: 60,
        clientesDeAnuncio: 1,
      }),
    );
    expect(j.particulas).toEqual({ total: 24, ateConversa: 6, ateCliente: 1 });
  });
});

describe("cartões com linha", () => {
  it("escreve a diferença com o sinal de menos de verdade", () => {
    expect(diferenca(15, 0)).toBe("+15");
    expect(diferenca(2, 5)).toBe("−3");
    expect(diferenca(4, 4)).toBe("0");
  });

  it("para custo, cair é bom", () => {
    expect(tomDa(10, 5)).toBe("sobe");
    expect(tomDa(10, 5, true)).toBe("desce");
    expect(tomDa(3, 5, true)).toBe("sobe");
    expect(tomDa(null, 5)).toBe("neutro");
  });

  it("o custo acumulado espera o primeiro contato", () => {
    expect(custoAcumulado([100, 100, 100], [0, 2, 1])).toEqual([0, 100, 100]);
  });

  it("monta os quatro cartões com a camada única", () => {
    const diario = [
      { leads: 0, won: 0 },
      { leads: 2, won: 0 },
    ];
    const cartoes = montaCartoes(
      metricas(),
      metricas({ conversas: 10, investidoCentavos: 50_000 }),
      diario,
      [100, 200],
    );
    expect(cartoes.map((c) => c.nome)).toEqual([
      "Investido",
      "Contatos no WhatsApp",
      "Custo por conversa de anúncio",
      "Clientes",
    ]);
    expect(cartoes[1]).toMatchObject({
      valor: "15",
      variacao: "+5",
      tom: "sobe",
      serie: [0, 2],
    });
    expect(cartoes[0].tom).toBe("neutro");
    expect(cartoes[0].serie).toEqual([100, 200]);
  });

  it("sem período anterior, a variação fica em branco", () => {
    expect(montaCartoes(metricas(), null, [], [])[1].variacao).toBe("—");
  });
});

describe("rosca e funil", () => {
  it("junta as origens menores em Outras", () => {
    const fatias = fatiasDeOrigem([
      { label: "Google Ads", leads: 9 },
      { label: "Site", leads: 3 },
      { label: "Direto", leads: 3 },
      { label: "Instagram", leads: 1 },
      { label: "Indicação", leads: 1 },
      { label: "Vazio", leads: 0 },
    ]);
    expect(fatias).toEqual([
      { nome: "Google Ads", valor: 9 },
      { nome: "Site", valor: 3 },
      { nome: "Direto", valor: 3 },
      { nome: "Outras", valor: 2 },
    ]);
  });

  it("o funil diz quantos por cento ficaram pelo caminho", () => {
    const linhas = linhasDoFunil([
      { nome: "Cliques", valor: 15 },
      { nome: "Conversas", valor: 4 },
      { nome: "Interesse", valor: 0 },
      { nome: "Clientes", valor: 0 },
    ]);
    expect(linhas.map((l) => l.queda)).toEqual([73, 100, null, null]);
    expect(linhas[0].largura).toBe(100);
    expect(linhas[1].largura).toBe(26.7);
  });
});
