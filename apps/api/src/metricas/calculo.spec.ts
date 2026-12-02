import { calculaMetricas, plataformaDoClique, ContatoParaMetricas, dataDaVenda, EntradaDasMetricas, porCada, VendaParaMetricas } from "./calculo";
import { instantesDo, noPeriodo } from "./periodo";

const NOVEMBRO = instantesDo({ de: "2026-11-01", ate: "2026-11-30" });
const DEZEMBRO = instantesDo({ de: "2026-12-01", ate: "2026-12-31" });

let seq = 0;
function contato(over: Partial<ContatoParaMetricas> = {}): ContatoParaMetricas {
  seq += 1;
  return {
    id: `lead-${seq}`,
    origem: "ANUNCIO",
    foraDasMetricas: false,
    firstContactAt: new Date("2026-11-10T15:00:00Z"),
    meetingScheduledAt: null,
    veioDeClique: false,
    plataformaDoAnuncio: "GOOGLE",
    ...over,
  };
}

function venda(over: Partial<VendaParaMetricas> = {}): VendaParaMetricas {
  return {
    leadId: null,
    leadForaDasMetricas: false,
    status: "CONFIRMED",
    amountCents: 100_00,
    occurredAt: new Date("2026-11-12T15:00:00Z"),
    confirmedAt: null,
    createdAt: new Date("2026-11-12T15:00:00Z"),
    ...over,
  };
}

function entrada(over: Partial<EntradaDasMetricas> = {}): EntradaDasMetricas {
  return { limites: NOVEMBRO, contatos: [], vendas: [], gastos: [], cliquesNoLink: [], ...over };
}

describe("calculaMetricas", () => {
  it("período vazio: tudo zero e os custos null, nunca zero nem infinito", () => {
    const m = calculaMetricas(entrada());
    expect(m.conversas).toBe(0);
    expect(m.clientes).toBe(0);
    expect(m.vendasConfirmadas).toBe(0);
    expect(m.investidoCentavos).toBe(0);
    expect(m.custoPorConversaCentavos).toBeNull();
    expect(m.custoPorClienteCentavos).toBeNull();
    expect(m.cliquesNoAnuncio).toBeNull();
    expect(m.conversasSegundoAMeta).toBeNull();
  });

  it("gasto sem nenhuma conversa de anúncio: custo por conversa é null", () => {
    const m = calculaMetricas(
      entrada({
        contatos: [contato({ origem: "ORGANICO_DIRETO" })],
        gastos: [{ plataforma: "GOOGLE", spendCents: 50_00, cliques: 10, conversasIniciadas: null }],
      }),
    );
    expect(m.investidoCentavos).toBe(50_00);
    expect(m.conversasDeAnuncio).toBe(0);
    expect(m.custoPorConversaCentavos).toBeNull();
  });

  it("separa anúncio, link e direto; o custo por conversa divide só pelas de anúncio", () => {
    const m = calculaMetricas(
      entrada({
        contatos: [
          contato({ origem: "ANUNCIO" }),
          contato({ origem: "ANUNCIO" }),
          contato({ origem: "LINK_RASTREAVEL", veioDeClique: true }),
          contato({ origem: "ORGANICO_DIRETO" }),
          contato({ origem: "DESCONHECIDO" }),
        ],
        gastos: [{ plataforma: "GOOGLE", spendCents: 100_00, cliques: 40, conversasIniciadas: null }],
      }),
    );
    expect(m.conversas).toBe(5);
    expect(m.conversasDeAnuncio).toBe(2);
    expect(m.conversasDeLink).toBe(1);
    expect(m.conversasRastreadas).toBe(3);
    // Sem origem conta como direto: não há prova de que veio de anúncio.
    expect(m.conversasDiretas).toBe(2);
    expect(m.custoPorConversaCentavos).toBe(50_00);
    expect(m.chegouAoWhatsApp).toBe(1);
  });

  it("contato fora das métricas não entra em conversa, cliente nem venda", () => {
    const fora = contato({ foraDasMetricas: true, meetingScheduledAt: new Date("2026-11-11T10:00:00Z") });
    const m = calculaMetricas(
      entrada({
        contatos: [contato(), fora],
        vendas: [venda({ leadId: fora.id, leadForaDasMetricas: true })],
      }),
    );
    expect(m.conversas).toBe(1);
    expect(m.foraDasMetricas).toBe(1);
    expect(m.clientes).toBe(0);
    expect(m.vendasConfirmadas).toBe(0);
  });

  it("cliente é quem agendou ou fechou, sem contar duas vezes quem fez as duas coisas", () => {
    const agendou = contato({ meetingScheduledAt: new Date("2026-11-11T10:00:00Z") });
    const fechou = contato({ origem: "LINK_RASTREAVEL" });
    const fezAsDuas = contato({ meetingScheduledAt: new Date("2026-11-11T10:00:00Z") });
    const m = calculaMetricas(
      entrada({
        contatos: [agendou, fechou, fezAsDuas, contato()],
        vendas: [venda({ leadId: fechou.id }), venda({ leadId: fezAsDuas.id })],
        gastos: [{ plataforma: "META", spendCents: 90_00, cliques: null, conversasIniciadas: 4 }],
      }),
    );
    expect(m.clientes).toBe(3);
    expect(m.clientesDeAnuncio).toBe(2);
    expect(m.custoPorClienteCentavos).toBe(45_00);
    expect(m.conversasSegundoAMeta).toBe(4);
  });

  it("venda a confirmar fica à parte e não conta como venda nem como cliente", () => {
    const lead = contato();
    const m = calculaMetricas(
      entrada({
        contatos: [lead],
        vendas: [venda({ leadId: lead.id, status: "PROBABLE" }), venda({ status: "POSSIBLE" }), venda({ status: "REJECTED" })],
      }),
    );
    expect(m.vendasConfirmadas).toBe(0);
    expect(m.vendasAConfirmar).toBe(2);
    expect(m.clientes).toBe(0);
  });

  it("venda a confirmar cai no mês em que aconteceu, e não no mês em que foi lançada", () => {
    const lancadaDepois = venda({
      status: "PROBABLE",
      occurredAt: new Date("2026-10-23T15:00:00Z"),
      confirmedAt: null,
      createdAt: new Date("2026-11-05T15:00:00Z"),
    });
    const outubro = instantesDo({ de: "2026-10-01", ate: "2026-10-31" });
    expect(calculaMetricas(entrada({ vendas: [lancadaDepois], limites: outubro })).vendasAConfirmar).toBe(1);
  });

  it("troca de período: o mesmo dado muda de mês sem aparecer nos dois", () => {
    const novembro = contato({ firstContactAt: new Date("2026-11-30T23:30:00-03:00") });
    const dezembro = contato({ firstContactAt: new Date("2026-12-01T00:30:00-03:00") });
    const vendas = [venda({ occurredAt: new Date("2026-12-01T01:00:00-03:00") })];
    const nov = calculaMetricas(entrada({ contatos: [novembro, dezembro], vendas }));
    const dez = calculaMetricas(entrada({ limites: DEZEMBRO, contatos: [novembro, dezembro], vendas }));
    // 23h30 de 30/11 em Brasília já é 01/12 em UTC, e continua sendo novembro.
    expect(nov.conversas).toBe(1);
    expect(dez.conversas).toBe(1);
    expect(nov.vendasConfirmadas).toBe(0);
    expect(dez.vendasConfirmadas).toBe(1);
  });

  it("investido respeita a plataforma pedida, e o detalhe por plataforma vem sempre inteiro", () => {
    const gastos = [
      { plataforma: "META" as const, spendCents: 415_00, cliques: null, conversasIniciadas: 8 },
      { plataforma: "GOOGLE" as const, spendCents: 338_00, cliques: 248, conversasIniciadas: null },
    ];
    const todas = calculaMetricas(entrada({ gastos }));
    const google = calculaMetricas(entrada({ gastos, plataforma: "GOOGLE" }));
    expect(todas.investidoCentavos).toBe(753_00);
    expect(google.investidoCentavos).toBe(338_00);
    expect(google.cliquesNoAnuncio).toBe(248);
    expect(google.investidoPorPlataforma).toEqual({ META: 415_00, GOOGLE: 338_00 });
  });

  it("com uma plataforma escolhida, o custo divide só pelas conversas dela", () => {
    const m = calculaMetricas(
      entrada({
        plataforma: "GOOGLE",
        contatos: [contato({ plataformaDoAnuncio: "GOOGLE" }), contato({ plataformaDoAnuncio: "META" }), contato({ plataformaDoAnuncio: "META" })],
        gastos: [
          { plataforma: "GOOGLE", spendCents: 60_00, cliques: 10, conversasIniciadas: null },
          { plataforma: "META", spendCents: 90_00, cliques: null, conversasIniciadas: 2 },
        ],
      }),
    );
    expect(m.conversasDeAnuncio).toBe(3);
    expect(m.custoPorConversaCentavos).toBe(60_00);
  });

  it("cliques no link contam só os reais", () => {
    const m = calculaMetricas(entrada({ cliquesNoLink: [{ real: true }, { real: false }, { real: true }] }));
    expect(m.cliquesNoLink).toBe(2);
  });

  it("receita soma só valores informados", () => {
    const m = calculaMetricas(entrada({ vendas: [venda({ amountCents: 300_00 }), venda({ amountCents: null })] }));
    expect(m.vendasConfirmadas).toBe(2);
    expect(m.receitaConfirmadaCentavos).toBe(300_00);
  });
});

describe("dataDaVenda", () => {
  it("usa quando aconteceu, depois quando foi confirmada, depois quando foi registrada", () => {
    const criada = new Date("2026-11-01T00:00:00Z");
    const confirmada = new Date("2026-11-02T00:00:00Z");
    const ocorreu = new Date("2026-11-03T00:00:00Z");
    expect(dataDaVenda(venda({ occurredAt: ocorreu, confirmedAt: confirmada, createdAt: criada }))).toBe(ocorreu);
    expect(dataDaVenda(venda({ occurredAt: null, confirmedAt: confirmada, createdAt: criada }))).toBe(confirmada);
    expect(dataDaVenda(venda({ occurredAt: null, confirmedAt: null, createdAt: criada }))).toBe(criada);
  });
});

describe("porCada", () => {
  it("devolve null com zero no divisor ou sem gasto", () => {
    expect(porCada(100, 0)).toBeNull();
    expect(porCada(0, 5)).toBeNull();
    expect(porCada(100, 3)).toBe(33);
  });
});

describe("noPeriodo", () => {
  it("é inclusivo nas duas pontas e falso para data nula", () => {
    expect(noPeriodo(NOVEMBRO.inicio, NOVEMBRO)).toBe(true);
    expect(noPeriodo(NOVEMBRO.fim, NOVEMBRO)).toBe(true);
    expect(noPeriodo(new Date(NOVEMBRO.fim.getTime() + 1), NOVEMBRO)).toBe(false);
    expect(noPeriodo(null, NOVEMBRO)).toBe(false);
  });
});

describe("plataformaDoClique", () => {
  const vazio = { gclid: null, fbclid: null, ctwaClid: null, utmSource: null };
  it("reconhece a Meta pela mensagem, o Google pelo gclid e cai na UTM por último", () => {
    expect(plataformaDoClique({ anuncioDaMeta: true, clique: null })).toBe("META");
    expect(plataformaDoClique({ anuncioDaMeta: false, clique: { ...vazio, gclid: "x" } })).toBe("GOOGLE");
    expect(plataformaDoClique({ anuncioDaMeta: false, clique: { ...vazio, fbclid: "x" } })).toBe("META");
    expect(plataformaDoClique({ anuncioDaMeta: false, clique: { ...vazio, utmSource: "Google" } })).toBe("GOOGLE");
    expect(plataformaDoClique({ anuncioDaMeta: false, clique: { ...vazio, utmSource: "instagram" } })).toBe("META");
    expect(plataformaDoClique({ anuncioDaMeta: false, clique: vazio })).toBeNull();
    expect(plataformaDoClique({ anuncioDaMeta: false, clique: null })).toBeNull();
  });
});
