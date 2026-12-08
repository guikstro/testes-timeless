import { MetricasService } from "../metricas/metricas.service";
import { diaCivilLocal, inicioDoDia } from "../common/tempo";
import { AnalyticsService } from "./analytics.service";
import { PrismaService } from "../common/prisma/prisma.service";

describe("AnalyticsService", () => {
  function buildService() {
    const prisma = {
      lead: { findMany: jest.fn().mockResolvedValue([]) },
      // O atendimento vem agregado do banco, não junto dos leads.
      $queryRaw: jest.fn().mockResolvedValue([]),
      whatsAppConnection: { findUnique: jest.fn().mockResolvedValue(null) },
      metaConnection: { findUnique: jest.fn().mockResolvedValue(null) },
      trackingLink: { count: jest.fn().mockResolvedValue(0) },
      // O expediente da organização entra no cálculo do tempo de resposta.
      organization: { findUnique: jest.fn().mockResolvedValue(null) },
      adSpend: { groupBy: jest.fn().mockResolvedValue([]) },
    };
    return { service: new AnalyticsService(prisma as unknown as PrismaService, { doPeriodo: jest.fn().mockResolvedValue({}) } as unknown as MetricasService), prisma };
  }

  it("não pede mensagem nenhuma junto dos leads", async () => {
    const { service, prisma } = buildService();

    await service.overview("org-1", 30);

    /*
      A regressão que motivou a mudança.

      A tela trazia toda mensagem de toda conversa de todo lead da janela para
      dentro do Node, para responder duas perguntas que cabem em três datas.
      O custo da tela mais acessada do produto crescia com o volume de
      conversa, e um único lead conversador dominava a consulta inteira.
    */
    const argumentos = prisma.lead.findMany.mock.calls[0][0] as { select: Record<string, unknown> };
    expect(argumentos.select).not.toHaveProperty("conversations");
    expect(argumentos.select.id).toBe(true);
  });

  it("mede a primeira resposta pelo agregado, com a mesma conta da ficha do lead", async () => {
    const { service, prisma } = buildService();
    const recebido = new Date("2026-01-01T12:00:00Z");
    const respondido = new Date("2026-01-01T12:02:30Z");
    prisma.lead.findMany.mockResolvedValueOnce([
      { id: "lead-1", status: "NEW", firstContactAt: recebido, qualifiedAt: null, wonAt: null, meetingScheduledAt: null, disqualifiedAt: null, sales: [], attribution: null },
    ]);
    // A primeira consulta é a do atendimento; a segunda, a da caixa de entrada.
    prisma.$queryRaw
      .mockResolvedValueOnce([
        { leadId: "lead-1", primeiroRecebido: recebido, primeiraResposta: respondido, ultimoSentido: "OUTBOUND" },
      ])
      .mockResolvedValueOnce([]);

    const resultado = await service.overview("org-1", 30);

    expect(resultado.atendimento.medianaPrimeiraRespostaSegundos).toBe(150);
    expect(resultado.atendimento.respondidos).toBe(1);
    expect(resultado.atendimento.semResposta).toBe(0);
    expect(resultado.atendimento.aguardando).toBe(0);
  });

  it("conta como aguardando pela mesma regra da caixa de entrada, no período", async () => {
    const { service, prisma } = buildService();
    const recebido = new Date("2026-01-01T12:00:00Z");
    prisma.lead.findMany.mockResolvedValueOnce([
      { id: "lead-1", status: "NEW", firstContactAt: recebido, qualifiedAt: null, wonAt: null, meetingScheduledAt: null, disqualifiedAt: null, sales: [], attribution: null },
    ]);
    prisma.$queryRaw
      .mockResolvedValueOnce([{ leadId: "lead-1", primeiroRecebido: recebido, primeiraResposta: null, ultimoSentido: "INBOUND" }])
      .mockResolvedValueOnce([{ id: "conv-1" }]);

    const resultado = await service.overview("org-1", 30);

    expect(resultado.atendimento.aguardando).toBe(1);
    expect(resultado.atendimento.semResposta).toBe(1);
    // A consulta da caixa recebe o recorte do período.
    const sql = prisma.$queryRaw.mock.calls[1][0] as { values: unknown[] };
    expect(sql.values.filter((v) => v instanceof Date).length).toBeGreaterThanOrEqual(3);
  });

  it("escopa a consulta à organização de quem pediu", async () => {
    const { service, prisma } = buildService();

    await service.overview("org-1", 30);

    expect(prisma.lead.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ organizationId: "org-1" }) }),
    );
  });

  it("monta a janela contando o dia de hoje", async () => {
    const { service, prisma } = buildService();

    const result = await service.overview("org-1", 7);

    const from = new Date(result.period.from);
    const to = new Date(result.period.to);

    // Compara os DIAS em Brasília, não milissegundos: `to` é o instante atual,
    // e o servidor roda em UTC enquanto o dia do cliente é o de Brasília.
    const soData = (d: Date) => Date.parse(`${diaCivilLocal(d)}T00:00:00Z`);
    const diasDeCalendario = Math.round((soData(to) - soData(from)) / 86_400_000);

    // 7 dias incluindo hoje são 6 dias completos para trás.
    expect(diasDeCalendario).toBe(6);
    // E começa à meia-noite de Brasília, qualquer que seja o fuso do servidor.
    expect(from.getTime()).toBe(inicioDoDia(diaCivilLocal(from)).getTime());
  });

  /**
   * Sem estes sinais a tela mostra "origem desconhecida: 100%" sem conseguir
   * dizer o que fazer a respeito.
   */
  it("informa o que ainda não foi conectado", async () => {
    const { service, prisma } = buildService();
    prisma.whatsAppConnection.findUnique.mockResolvedValue({ status: "CONNECTED" });
    prisma.metaConnection.findUnique.mockResolvedValue({ status: "DISCONNECTED" });
    prisma.trackingLink.count.mockResolvedValue(3);

    const result = await service.overview("org-1", 30);

    expect(result.setup).toEqual({
      whatsappConnected: true,
      metaConnected: false,
      trackingLinkCount: 3,
    });
  });

  it("trata a ausência de conexão como não conectado, sem quebrar", async () => {
    const { service } = buildService();

    const result = await service.overview("org-1", 30);

    expect(result.setup.whatsappConnected).toBe(false);
    expect(result.setup.metaConnected).toBe(false);
  });

  it("não conta links removidos", async () => {
    const { service, prisma } = buildService();

    await service.overview("org-1", 30);

    expect(prisma.trackingLink.count).toHaveBeenCalledWith({
      where: { organizationId: "org-1", deletedAt: null },
    });
  });

  it("devolve um período vazio coerente quando não há lead nenhum", async () => {
    const { service } = buildService();

    const result = await service.overview("org-1", 30);

    expect(result.totals.leads).toBe(0);
    expect(result.totals.qualificationRate).toBeNull();
    expect(result.byOrigin).toEqual([]);
    // A série existe mesmo vazia, para o gráfico ter eixo.
    expect(result.daily).toHaveLength(30);
  });
})

describe("AnalyticsService.desempenhoPorCampanha", () => {
  function buildService(campanhas: unknown[] = [], leads: unknown[] = []) {
    const prisma = {
      organization: { findUnique: jest.fn().mockResolvedValue({ currency: "BRL" }) },
      campaign: { findMany: jest.fn().mockResolvedValue(campanhas) },
      lead: { findMany: jest.fn().mockResolvedValue(leads) },
      // A cobertura: sem conexão nenhuma, ela não restringe nada.
      metaConnection: { findUnique: jest.fn().mockResolvedValue(null) },
      googleAdsConexao: { findUnique: jest.fn().mockResolvedValue(null) },
      adSpend: { aggregate: jest.fn().mockResolvedValue({ _min: { date: null } }), groupBy: jest.fn().mockResolvedValue([]) },
      ad: { findMany: jest.fn().mockResolvedValue([]) },
    };
    return { service: new AnalyticsService(prisma as unknown as PrismaService, { doPeriodo: jest.fn().mockResolvedValue({}) } as unknown as MetricasService), prisma };
  }

  it("dá a cada campanha a imagem de um anúncio ativo, antes da de um pausado", async () => {
    const { service, prisma } = buildService([
      { id: "c1", externalId: "ext-1", name: "Campanha", platform: "META", status: "ACTIVE", criadaNaPlataformaEm: null, objetivo: null, spend: [{ date: new Date("2026-09-10T00:00:00.000Z"), amountCents: 1000, impressions: 10, clicks: 1, conversasNaPlataforma: null }] },
    ]);
    prisma.ad.findMany.mockResolvedValue([
      { imagemUrl: "https://img/pausado.jpg", status: "PAUSED", adSet: { campaign: { externalId: "ext-1" } } },
      { imagemUrl: "https://img/ativo.jpg", status: "ACTIVE", adSet: { campaign: { externalId: "ext-1" } } },
    ]);

    const resultado = await service.desempenhoPorCampanha("org-1", { de: "2026-09-01", ate: "2026-09-30" }, null);

    expect(resultado.campanhas[0].imagemUrl).toBe("https://img/ativo.jpg");
  });

  /*
    A Meta conectada em 23/09 tem dado desde 16/09 (sete dias para trás).
    Setembro contra agosto compararia um mês com quinze dias de nada.
  */
  it("marca como parcial a comparação que começa antes da Meta ter dado aqui", async () => {
    const { service, prisma } = buildService();
    prisma.metaConnection.findUnique.mockResolvedValue({ status: "CONNECTED", connectedAt: new Date("2026-09-23T15:00:00.000Z") });

    const resultado = await service.desempenhoPorCampanha(
      "org-1",
      { de: "2026-09-01", ate: "2026-09-30" },
      { de: "2026-08-01", ate: "2026-08-31" },
    );

    expect(resultado.cobertura).toEqual({ desde: "2026-09-16", limitadaPor: "META", googleSemHistorico: false });
    expect(resultado.parcial).toEqual({ atual: true, comparacao: true });
  });

  it("o gasto guardado de antes, de outra conexão, também conta como coberto", async () => {
    const { service, prisma } = buildService();
    prisma.metaConnection.findUnique.mockResolvedValue({ status: "CONNECTED", connectedAt: new Date("2026-09-23T15:00:00.000Z") });
    prisma.adSpend.aggregate.mockImplementation(async (args: { where: { campaign: { platform: string } } }) => ({
      _min: { date: args.where.campaign.platform === "META" ? new Date("2026-05-01T00:00:00.000Z") : null },
    }));

    const resultado = await service.desempenhoPorCampanha("org-1", { de: "2026-09-01", ate: "2026-09-30" }, { de: "2026-08-01", ate: "2026-08-31" });

    expect(resultado.cobertura.desde).toBe("2026-05-01");
    expect(resultado.parcial).toEqual({ atual: false, comparacao: false });
  });

  const marco = { de: "2026-03-01", ate: "2026-03-31" };

  it("consulta as duas janelas quando há comparação, e só uma quando não há", async () => {
    const semComparacao = buildService();
    await semComparacao.service.desempenhoPorCampanha("org-1", marco, null);
    expect(semComparacao.prisma.lead.findMany).toHaveBeenCalledTimes(1);

    const comComparacao = buildService();
    await comComparacao.service.desempenhoPorCampanha("org-1", marco, { de: "2026-07-01", ate: "2026-07-31" });
    expect(comComparacao.prisma.lead.findMany).toHaveBeenCalledTimes(2);
  });

  it("monta a janela do lead no horário de Brasília e a do gasto em UTC", async () => {
    const { service, prisma } = buildService();

    await service.desempenhoPorCampanha("org-1", marco, null);

    const where = prisma.lead.findMany.mock.calls[0][0].where;
    expect(where.organizationId).toBe("org-1");
    // Meia-noite em Brasília são três da manhã em UTC. Sem este deslocamento,
    // o lead que chegou às 22h do dia 31 entraria no mês seguinte.
    expect(where.firstContactAt.gte.toISOString()).toBe("2026-03-01T03:00:00.000Z");
    expect(where.firstContactAt.lte.toISOString()).toBe("2026-04-01T02:59:59.999Z");

    // O gasto não é instante, é dia civil gravado na meia-noite UTC: a janela
    // dele acompanha esse eixo, ou nenhuma linha casaria.
    const gasto = prisma.campaign.findMany.mock.calls[0][0].select.spend.where.date;
    expect(gasto.gte.toISOString()).toBe("2026-03-01T00:00:00.000Z");
    expect(gasto.lte.toISOString()).toBe("2026-03-31T00:00:00.000Z");
  });

  it("cruza o lead com a campanha pelo id externo do clique", async () => {
    const { service } = buildService(
      [
        {
          id: "c1",
          externalId: "ext-1",
          name: "Institucional",
          platform: "GOOGLE",
          spend: [{ date: new Date("2026-03-02T00:00:00.000Z"), spendCents: 20000 }],
        },
      ],
      [
        {
          qualifiedAt: new Date("2026-03-03T10:00:00.000Z"),
          wonAt: new Date("2026-03-05T10:00:00.000Z"),
          sales: [{ amountCents: 90000, occurredAt: new Date("2026-01-10T12:00:00Z") }],
          attribution: { evidence: null, trackingClick: { campaignId: "ext-1", adsetId: null, adId: null } },
        },
        // Sem atribuição nenhuma: entra na contagem à parte, não numa campanha.
        { qualifiedAt: null, wonAt: null, sales: [], attribution: null },
      ],
    );

    const resultado = await service.desempenhoPorCampanha("org-1", marco, null);

    expect(resultado.campanhas).toHaveLength(1);
    expect(resultado.campanhas[0].atual).toMatchObject({
      nome: "Institucional",
      gastoCentavos: 20000,
      leads: 1,
      vendas: 1,
      receitaCentavos: 90000,
      custoPorLeadCentavos: 20000,
      roas: 4.5,
    });
    expect(resultado.semCampanha).toEqual({ atual: 1, anterior: 0 });
    expect(resultado.totais).toEqual({
      gastoCentavos: 20000,
      leads: 1,
      vendas: 1,
      clientes: 1,
      receitaCentavos: 90000,
      conversasNaPlataforma: null,
      // Gasto lançado sem entrega (CSV): sem número, e nunca zero.
      impressoes: null,
      cliques: null,
      entregaCompleta: false,
      ctr: null,
      cpmCentavos: null,
      cpcCentavos: null,
      custoPorConversaCentavos: null,
    });
  });

  it("aceita o id da campanha vindo só da evidência, como no clique para WhatsApp", async () => {
    const { service } = buildService(
      [{ id: "c1", externalId: "ext-9", name: "CTWA", platform: "META", spend: [] }],
      [{ qualifiedAt: null, wonAt: null, sales: [], attribution: { evidence: { campaignId: "ext-9" }, trackingClick: null } }],
    );

    const resultado = await service.desempenhoPorCampanha("org-1", marco, null);

    expect(resultado.campanhas[0].atual!.leads).toBe(1);
  });

  it("deixa de fora a campanha que não teve gasto nem lead na janela", async () => {
    const { service } = buildService(
      [
        { id: "c1", externalId: "ext-1", name: "Parada", platform: "GOOGLE", spend: [] },
        {
          id: "c2",
          externalId: "ext-2",
          name: "Ativa",
          platform: "GOOGLE",
          spend: [{ date: new Date("2026-03-02T00:00:00.000Z"), spendCents: 100 }],
        },
      ],
      [],
    );

    const resultado = await service.desempenhoPorCampanha("org-1", marco, null);

    expect(resultado.campanhas.map((linha) => linha.nome)).toEqual(["Ativa"]);
  });
});
