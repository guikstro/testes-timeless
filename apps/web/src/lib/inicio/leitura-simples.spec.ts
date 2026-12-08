import { fraseDoTopo, fraseSemMedicao, maiorPerda, oQueFunciona, oQueTrocar, type CampanhaDoInicio } from "./leitura-simples";

const campanha = (parcial: Partial<CampanhaDoInicio>): CampanhaDoInicio => ({
  externalId: parcial.nome ?? "x",
  nome: "x",
  plataforma: "GOOGLE",
  gastoCentavos: 0,
  cliques: null,
  conversas: 0,
  qualificados: 0,
  clientes: 0,
  custoPorClienteAntesCentavos: null,
  ...parcial,
});

const texto = (f: ReturnType<typeof fraseDoTopo>) => `${f.antes}${f.destaque}${f.depois}`;

describe("fraseDoTopo", () => {
  const base = { clientesDeAnuncio: 9, clientes: 11, conversasRastreadas: 86, investidoCentavos: 438_000, custoPorClienteCentavos: 48_667 };

  it("conta os clientes dos anúncios e compara com o período anterior", () => {
    const f = fraseDoTopo(base, { ...base, clientesDeAnuncio: 6, custoPorClienteCentavos: 60_000 }, "este mês");
    expect(texto(f)).toBe("Seus anúncios trouxeram 9 clientes este mês, 3 a mais que no período anterior.");
    expect(f.apoio).toMatch(/^Ao todo foram 11 clientes, 2 chegaram sem anúncio\. Você investiu R\$\s4\.380\. Cada cliente saiu por R\$\s487, mais barato que no período anterior\.$/);
  });

  it("sem investimento, conta todos e diz quantos vieram dos anúncios", () => {
    const f = fraseDoTopo({ ...base, investidoCentavos: 0, clientes: 9, clientesDeAnuncio: 3 }, null, "este mês");
    expect(texto(f)).toBe("Você ganhou 9 clientes este mês, 3 deles pelos anúncios.");
  });

  it("sem cliente, fala de quem chamou", () => {
    const f = fraseDoTopo({ ...base, clientesDeAnuncio: 0, clientes: 0, conversasRastreadas: 1 }, null, "hoje");
    expect(texto(f)).toBe("1 pessoa chamou no WhatsApp hoje, e ninguém virou cliente ainda.");
  });

  it("sem anúncio, conta todos os clientes e não fala de dinheiro", () => {
    const f = fraseDoTopo({ ...base, investidoCentavos: 0, clientes: 1 }, null, "este mês");
    expect(texto(f)).toBe("Você ganhou 1 cliente este mês.");
    expect(f.apoio).toBeNull();
  });
});

describe("cartões", () => {
  const trabalhista = campanha({ nome: "Trabalhista", gastoCentavos: 192_000, conversas: 38, qualificados: 14, clientes: 5 });
  const rescisao = campanha({ nome: "Rescisão", gastoCentavos: 86_000, conversas: 15, clientes: 2 });
  const gestante = campanha({ nome: "Gestante", plataforma: "META", gastoCentavos: 160_000, conversas: 21, clientes: 2 });

  it("o que funciona é o cliente mais barato", () => {
    const c = oQueFunciona([trabalhista, rescisao, gestante])!;
    expect(c.campanha.nome).toBe("Trabalhista");
    expect(c.frase).toBe('"Trabalhista" no Google trouxe 5 dos 9 clientes dos anúncios.');
  });

  it("o que trocar custa bem mais por cliente que o melhor", () => {
    const melhor = oQueFunciona([trabalhista, rescisao, gestante]);
    const c = oQueTrocar([trabalhista, rescisao, gestante], melhor)!;
    expect(c.campanha.nome).toBe("Gestante");
    expect(c.explicacao).toContain("quase o dobro");
  });

  it("gasto sem cliente precisa trocar; gasto pequeno não", () => {
    const parada = campanha({ nome: "Parada", gastoCentavos: 50_000, conversas: 4 });
    const pequena = campanha({ nome: "Pequena", gastoCentavos: 3_000 });
    const c = oQueTrocar([trabalhista, parada, pequena], oQueFunciona([trabalhista]))!;
    expect(c.campanha.nome).toBe("Parada");
    expect(c.frase).toMatch(/não trouxe cliente/);
    expect(oQueTrocar([trabalhista, pequena], oQueFunciona([trabalhista]))).toBeNull();
  });

  it("sem cliente nenhum, nada está funcionando", () => {
    expect(oQueFunciona([campanha({ gastoCentavos: 10_000, conversas: 3 })])).toBeNull();
  });
});

describe("maiorPerda", () => {
  it("marca o passo que mais perde gente", () => {
    expect(maiorPerda([{ valor: 410 }, { valor: 21 }, { valor: 8 }, { valor: 2 }])).toBe(1);
    expect(maiorPerda([{ valor: null }, { valor: 20 }, { valor: 2 }, { valor: 1 }])).toBe(2);
  });
});

describe("frase sem o WhatsApp medindo", () => {
  it("diz quanto foi investido e o que a Meta contou", () => {
    const frase = fraseSemMedicao({ investidoCentavos: 92_500, conversasSegundoAMeta: 14, cliquesNoAnuncio: 300 }, "nos últimos 30 dias");
    expect(`${frase.antes}${frase.destaque}${frase.depois}`.replace(/\s/g, " ")).toBe("Você investiu R$ 925 em anúncios nos últimos 30 dias.");
    expect(frase.apoio).toBe("Segundo a Meta, 14 conversas começaram pelos anúncios.");
  });

  it("sem gasto, diz isso e mais nada", () => {
    const frase = fraseSemMedicao({ investidoCentavos: 0, conversasSegundoAMeta: null, cliquesNoAnuncio: null }, "hoje");
    expect(`${frase.antes}${frase.destaque}${frase.depois}`).toBe("Nenhum gasto em anúncios hoje.");
    expect(frase.apoio).toBeNull();
  });
});
