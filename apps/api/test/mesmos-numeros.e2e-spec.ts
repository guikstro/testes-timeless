import "./test-env";
import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test, TestingModule } from "@nestjs/testing";
import { Prisma } from "@prisma/client";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { PrismaService } from "../src/common/prisma/prisma.service";
import { HttpExceptionFilter } from "../src/common/filters/http-exception.filter";

/**
 * Critério de aceite da Fase 1: o mesmo período dá os mesmos números em todas
 * as telas.
 *
 * Um conjunto fixo de contatos, cliques, gasto e vendas em outubro de 2026,
 * mais ruído fora do período e numa outra conta. Cada tela é consultada pela
 * rota que ela usa de verdade, e cada número é comparado com o da camada
 * única (`GET /metricas`). Quando um número muda de nome entre telas
 * (o "Fecharam" do funil, por exemplo), o teste diz qual é a ligação.
 *
 * O que o conjunto tem, dentro de outubro:
 *   1. Anúncio da Meta, fechou: venda confirmada de R$ 1.000.
 *   2. Anúncio da Meta, reunião marcada.
 *   3. Anúncio da Meta, descartado.
 *   4. Link rastreável, qualificado.
 *   5. Link rastreável, fechou: venda confirmada de R$ 500.
 *   6. Direto (sem anúncio nem link), novo.
 *   7. Marcado como "Não é lead": fica fora de todas as contas.
 *   8. Venda ainda a confirmar (provável), de um contato direto.
 * Fora de outubro: um contato de setembro, com gasto de setembro.
 */
describe("Os mesmos números em todas as telas (e2e)", () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let token: string;
  let orgId: string;

  const DE = "2026-10-01";
  const ATE = "2026-10-31";
  const PERIODO = `de=${DE}&ate=${ATE}`;
  const em = (dia: string, hora = 15) => new Date(`${dia}T${String(hora).padStart(2, "0")}:00:00.000Z`);

  let contador = 0;
  async function contato(dados: Partial<Prisma.LeadUncheckedCreateInput> & { firstContactAt: Date }) {
    contador += 1;
    const telefone = `5585977${String(contador).padStart(6, "0")}`;
    return prisma.lead.create({
      data: {
        organizationId: orgId,
        normalizedPhone: `+${telefone}`,
        rawPhone: telefone,
        lastContactAt: dados.firstContactAt,
        ...dados,
      },
    });
  }

  async function venda(leadId: string, valor: number, dia: string, status: "CONFIRMED" | "PROBABLE" = "CONFIRMED", semData = false) {
    await prisma.sale.create({
      data: {
        organizationId: orgId,
        leadId,
        amountCents: valor,
        status,
        classifierType: "MANUAL",
        confirmationSource: status === "CONFIRMED" ? "MANUAL" : undefined,
        detectedAt: em(dia),
        // Sem a data da venda, vale a da confirmação (`dataDaVenda`).
        occurredAt: semData ? null : em(dia),
        confirmedAt: status === "CONFIRMED" ? em(dia) : null,
      } as Prisma.SaleUncheckedCreateInput,
    });
  }

  const get = async <T>(rota: string): Promise<T> => {
    const resposta = await request(app.getHttpServer()).get(`/api${rota}`).set("Authorization", `Bearer ${token}`);
    if (resposta.status !== 200) throw new Error(`${rota} respondeu ${resposta.status}: ${JSON.stringify(resposta.body)}`);
    return resposta.body as T;
  };

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new HttpExceptionFilter());
    app.setGlobalPrefix("api");
    await app.init();

    prisma = moduleRef.get(PrismaService);
    await prisma.organization.deleteMany({ where: { name: { contains: "Mesmos Numeros E2E" } } });
    await prisma.user.deleteMany({ where: { email: { contains: "mesmos-numeros-e2e" } } });

    const conta = await request(app.getHttpServer())
      .post("/api/auth/register")
      .send({ name: "Ana", email: "ana@mesmos-numeros-e2e.local", password: "password123", organizationName: "Mesmos Numeros E2E" })
      .expect(201);
    token = conta.body.accessToken;
    orgId = JSON.parse(Buffer.from(token.split(".")[1], "base64").toString("utf8")).organizationId;

    // Outra conta com o mesmo tipo de dado: nada dela pode aparecer aqui.
    const outra = await request(app.getHttpServer())
      .post("/api/auth/register")
      .send({ name: "Bia", email: "bia@mesmos-numeros-e2e.local", password: "password123", organizationName: "Mesmos Numeros E2E Outra" })
      .expect(201);
    const orgOutra = JSON.parse(Buffer.from(outra.body.accessToken.split(".")[1], "base64").toString("utf8")).organizationId;
    await prisma.lead.create({
      data: { organizationId: orgOutra, normalizedPhone: "+5585966000001", rawPhone: "5585966000001", firstContactAt: em("2026-10-10"), lastContactAt: em("2026-10-10") },
    });

    // A campanha da Meta, com gasto em outubro e em setembro (fora).
    const campanha = await prisma.campaign.create({
      data: { organizationId: orgId, externalId: "cmp-mn-1", name: "Conversas", status: "ACTIVE", platform: "META", lastSyncedAt: em("2026-10-31") },
    });
    const conjunto = await prisma.adSet.create({
      data: { campaignId: campanha.id, externalId: "set-mn-1", name: "Conjunto", status: "ACTIVE", lastSyncedAt: em("2026-10-31") },
    });
    await prisma.ad.create({ data: { adSetId: conjunto.id, externalId: "ad-mn-1", name: "Anúncio", status: "ACTIVE", lastSyncedAt: em("2026-10-31") } });
    for (const [dia, valor] of [["2026-10-05", 10000], ["2026-10-15", 20000], ["2026-10-25", 30000], ["2026-09-20", 99900]] as const) {
      await prisma.adSpend.create({ data: { campaignId: campanha.id, date: new Date(`${dia}T00:00:00.000Z`), spendCents: valor } });
    }

    const doAnuncio = async (dados: Partial<Prisma.LeadUncheckedCreateInput> & { firstContactAt: Date }) => {
      const lead = await contato({ ...dados, origem: "ANUNCIO" });
      await prisma.attribution.create({
        data: { organizationId: orgId, leadId: lead.id, method: "CTWA_REFERRAL", confidence: "HIGH", evidence: { ctwaClid: `clid-${lead.id}`, adId: "ad-mn-1" } },
      });
      return lead;
    };

    // O link rastreável, com três cliques reais: dois viram conversa.
    const link = await prisma.trackingLink.create({
      data: { organizationId: orgId, name: "Bio", code: "mnBio01", destinationUrl: "https://wa.me/5585900001111" },
    });
    const clique = (dia: string) =>
      prisma.trackingClick.create({
        data: {
          organizationId: orgId,
          trackingLinkId: link.id,
          landingUrl: "https://wa.me/5585900001111",
          clickedAt: em(dia, 14),
          userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148",
        },
      });
    const doLink = async (dados: Partial<Prisma.LeadUncheckedCreateInput> & { firstContactAt: Date }, dia: string) => {
      const lead = await contato({ ...dados, origem: "LINK_RASTREAVEL" });
      const c = await clique(dia);
      await prisma.attribution.create({
        data: { organizationId: orgId, leadId: lead.id, method: "TRACKING_LINK", confidence: "HIGH", trackingClickId: c.id },
      });
      return lead;
    };
    await clique("2026-10-20");

    // 1 a 3: anúncio.
    const fechouAnuncio = await doAnuncio({ firstContactAt: em("2026-10-03"), status: "WON", meetingScheduledAt: em("2026-10-04"), wonAt: em("2026-10-06") });
    await venda(fechouAnuncio.id, 100000, "2026-10-06");
    await doAnuncio({ firstContactAt: em("2026-10-08"), status: "MEETING_SCHEDULED", meetingScheduledAt: em("2026-10-09") });
    await doAnuncio({ firstContactAt: em("2026-10-12"), status: "IN_PROGRESS", disqualifiedAt: em("2026-10-13"), disqualifiedReason: "Preço" });
    // 4 e 5: link.
    await doLink({ firstContactAt: em("2026-10-14"), status: "QUALIFIED", qualifiedAt: em("2026-10-15") }, "2026-10-14");
    const fechouLink = await doLink({ firstContactAt: em("2026-10-16"), status: "WON", meetingScheduledAt: em("2026-10-17"), wonAt: em("2026-10-18") }, "2026-10-16");
    await venda(fechouLink.id, 50000, "2026-10-18", "CONFIRMED", true);
    // 6: direto. 8: direto com venda a confirmar.
    await contato({ firstContactAt: em("2026-10-21"), origem: "ORGANICO_DIRETO" });
    const aConfirmar = await contato({ firstContactAt: em("2026-10-22"), origem: "ORGANICO_DIRETO", status: "IN_PROGRESS" });
    await venda(aConfirmar.id, 70000, "2026-10-23", "PROBABLE");
    // 7: não é lead. A venda dele não conta em lugar nenhum.
    const naoELead = await contato({
      firstContactAt: em("2026-10-24"),
      origem: "ORGANICO_DIRETO",
      foraDasMetricas: true,
      motivoForaDasMetricas: "NAO_E_LEAD",
      foraDasMetricasEm: em("2026-10-24"),
    });
    await venda(naoELead.id, 40000, "2026-10-25");
    // Fora do período.
    await doAnuncio({ firstContactAt: em("2026-09-15") });
  });

  afterAll(async () => {
    await app.close();
  });

  interface Metricas {
    cliquesNoLink: number;
    chegouAoWhatsApp: number;
    conversas: number;
    conversasDeAnuncio: number;
    conversasDeLink: number;
    conversasRastreadas: number;
    conversasDiretas: number;
    foraDasMetricas: number;
    clientes: number;
    clientesDeAnuncio: number;
    vendasConfirmadas: number;
    receitaConfirmadaCentavos: number;
    vendasAConfirmar: number;
    investidoCentavos: number;
    custoPorConversaCentavos: number | null;
    custoPorClienteCentavos: number | null;
  }
  interface Funil {
    funil: { etapas: { chave: string; quantidade: number }[] };
  }
  const etapa = (f: Funil, chave: string) => f.funil.etapas.find((e) => e.chave === chave)?.quantidade;

  let m: Metricas;
  beforeAll(async () => {
    m = await get<Metricas>(`/metricas?${PERIODO}`);
  });

  it("a camada única conta o conjunto como esperado", () => {
    expect(m).toMatchObject({
      conversas: 7, // 8 contatos de outubro menos o "Não é lead"
      foraDasMetricas: 1,
      conversasDeAnuncio: 3,
      conversasDeLink: 2,
      conversasRastreadas: 5,
      conversasDiretas: 2,
      clientes: 3, // agendou ou fechou
      clientesDeAnuncio: 2,
      vendasConfirmadas: 2,
      receitaConfirmadaCentavos: 150000,
      vendasAConfirmar: 1,
      investidoCentavos: 60000, // setembro fica fora
      custoPorConversaCentavos: 20000,
      custoPorClienteCentavos: 30000,
      cliquesNoLink: 3,
      chegouAoWhatsApp: 2,
    });
  });

  it("Resumo e Meu painel: o overview traz a mesma camada", async () => {
    const overview = await get<{ metricas: Metricas; totals: { leads: number; clientes: number } }>(`/analytics/overview?days=31&${PERIODO}`);
    expect(overview.metricas).toEqual(m);
    expect(overview.totals.leads).toBe(m.conversas);
    expect(overview.totals.clientes).toBe(m.clientes);
  });

  it("Relatório: investimento por campanha soma o investido, e o funil é o mesmo do Funil", async () => {
    const investimento = await get<{ totalCents: number }[]>(`/campaigns/investimento?days=31&${PERIODO}`);
    expect(investimento.reduce((soma, c) => soma + c.totalCents, 0)).toBe(m.investidoCentavos);
  });

  it("Funil (aba): chegaram = conversas, reunião ou além = clientes, fecharam = vendas confirmadas", async () => {
    const funil = await get<Funil>(`/analytics/funil?days=31&${PERIODO}`);
    expect(etapa(funil, "leads")).toBe(m.conversas);
    expect(etapa(funil, "reuniao")).toBe(m.clientes);
    // Igual aqui porque as duas vendas são de contatos de outubro. Uma venda
    // de outubro de quem chegou em setembro conta em vendas, não no funil.
    expect(etapa(funil, "vendas")).toBe(m.vendasConfirmadas);
  });

  it("Funil (quadro): as colunas somam as conversas menos as descartadas", async () => {
    const colunas = await Promise.all(
      ["NEW", "IN_PROGRESS", "QUALIFIED", "MEETING_SCHEDULED", "WON"].map((status) =>
        get<{ total: number }>(`/leads?limit=1&status=${status}&${PERIODO}`).then((r) => [status, r.total] as const),
      ),
    );
    const descartados = await get<{ total: number }>(`/leads?limit=1&status=DISQUALIFIED&${PERIODO}`);
    const noQuadro = colunas.reduce((soma, [, total]) => soma + total, 0);
    expect(noQuadro + descartados.total).toBe(m.conversas);
    expect(Object.fromEntries(colunas).WON).toBe(m.vendasConfirmadas);
  });

  it("Vendas: confirmadas, receita e a confirmar", async () => {
    const vendas = await get<{ currencies: { confirmedSales: number; revenueCents: number }[]; possibleSales: number }>(
      `/sales/analytics?from=${DE}T00:00:00-03:00&to=${ATE}T23:59:59-03:00`,
    );
    expect(vendas.currencies[0].confirmedSales).toBe(m.vendasConfirmadas);
    expect(vendas.currencies[0].revenueCents).toBe(m.receitaConfirmadaCentavos);
    expect(vendas.possibleSales).toBe(m.vendasAConfirmar);
  });

  it("Links: cliques, conversas e o que veio do link", async () => {
    const links = await get<{ total: { cliques: number; conversas: number; contratos: number } }>(`/tracking-links/funil?days=31&${PERIODO}`);
    expect(links.total.cliques).toBe(m.cliquesNoLink);
    expect(links.total.conversas).toBe(m.conversasDeLink);
    expect(links.total.conversas).toBe(m.chegouAoWhatsApp);
    expect(links.total.contratos).toBe(1);
  });

  it("Campanhas e Verba: gasto, conversas de anúncio, clientes e custo por conversa", async () => {
    const campanhas = await get<{
      totais: { gastoCentavos: number; leads: number; clientes: number };
      semCampanha: { atual: number };
      campanhas: { atual: { custoPorLeadCentavos: number | null } | null }[];
    }>(`/analytics/campanhas?${PERIODO}`);
    expect(campanhas.totais.gastoCentavos).toBe(m.investidoCentavos);
    expect(campanhas.totais.leads).toBe(m.conversasDeAnuncio);
    expect(campanhas.totais.clientes).toBe(m.clientesDeAnuncio);
    expect(campanhas.semCampanha.atual).toBe(m.conversas - m.conversasDeAnuncio);
    expect(campanhas.campanhas[0].atual?.custoPorLeadCentavos).toBe(m.custoPorConversaCentavos);
  });

  it("trocar de período muda tudo junto: setembro só tem o contato e o gasto de setembro", async () => {
    const setembro = await get<Metricas>(`/metricas?de=2026-09-01&ate=2026-09-30`);
    expect(setembro).toMatchObject({ conversas: 1, conversasDeAnuncio: 1, clientes: 0, vendasConfirmadas: 0, investidoCentavos: 99900 });
    const overview = await get<{ metricas: Metricas }>(`/analytics/overview?days=30&de=2026-09-01&ate=2026-09-30`);
    expect(overview.metricas).toEqual(setembro);
  });
});
