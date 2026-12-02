import { corrigePlural } from "./texto";
import { cabeMaisUm, configuracaoDaCota, fimDoDiaDaCota, inicioDoDiaDaCota } from "./cota";
import { IaIndisponivel, IaService } from "./ia.service";
import { classificaFalha, FalhaDoModelo, ModeloDeIa, PedidoAoModelo, RespostaDoModelo } from "./modelo";
import { ChatService, metricasParaAIa, periodoValido } from "./chat.service";
import { AnalisesService, blocosValidos, itensValidos, periodoAnterior } from "./analises.service";
import { Metricas } from "../metricas/calculo";

const configuracao = { pedidosPorDia: 100, limitePorCliente: 30 };

describe("cota", () => {
  it("o chat usa a cota inteira; o Início para em 60%", () => {
    const base = { usadosPeloCliente: 0, limiteDoCliente: null, configuracao };
    expect(cabeMaisUm({ ...base, recurso: "inicio", usadosHoje: 59 })).toBeNull();
    expect(cabeMaisUm({ ...base, recurso: "inicio", usadosHoje: 60 })).toBe("cota_do_dia");
    expect(cabeMaisUm({ ...base, recurso: "chat", usadosHoje: 99 })).toBeNull();
    expect(cabeMaisUm({ ...base, recurso: "chat", usadosHoje: 100 })).toBe("cota_do_dia");
  });

  it("respeita o limite do cliente, o próprio ou o padrão", () => {
    const base = { recurso: "chat" as const, usadosHoje: 10, configuracao };
    expect(cabeMaisUm({ ...base, usadosPeloCliente: 30, limiteDoCliente: null })).toBe("cota_do_cliente");
    expect(cabeMaisUm({ ...base, usadosPeloCliente: 30, limiteDoCliente: 40 })).toBeNull();
    expect(cabeMaisUm({ ...base, usadosPeloCliente: 0, limiteDoCliente: 0 })).toBe("cota_do_cliente");
  });

  it("lê a configuração do ambiente e ignora valor inválido", () => {
    expect(configuracaoDaCota({ IA_PEDIDOS_POR_DIA: "500", IA_LIMITE_POR_CLIENTE: "abc" })).toEqual({
      pedidosPorDia: 500,
      limitePorCliente: 60,
    });
  });

  it("o dia da cota começa à meia-noite do Pacífico, com e sem horário de verão", () => {
    // 02/12/2026 10h em Brasília = 05h no Pacífico (UTC-8).
    expect(inicioDoDiaDaCota(new Date("2026-12-02T13:00:00Z")).toISOString()).toBe("2026-12-02T08:00:00.000Z");
    // 03h no Brasil ainda é o dia anterior no Pacífico.
    expect(inicioDoDiaDaCota(new Date("2026-12-02T06:00:00Z")).toISOString()).toBe("2026-12-01T08:00:00.000Z");
    // Julho: UTC-7.
    expect(inicioDoDiaDaCota(new Date("2026-07-10T20:00:00Z")).toISOString()).toBe("2026-07-10T07:00:00.000Z");
    expect(fimDoDiaDaCota(new Date("2026-12-02T13:00:00Z")).toISOString()).toBe("2026-12-03T08:00:00.000Z");
  });
});

describe("classificaFalha", () => {
  it("separa a cota do dia da cota por minuto", () => {
    expect(classificaFalha(new Error('429 {"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}')).tipo).toBe("cota_por_dia");
    expect(classificaFalha(new Error("429 Resource has been exhausted")).tipo).toBe("cota_por_minuto");
    expect(classificaFalha(new Error("500 internal")).tipo).toBe("outra");
  });
});

/** Um banco mínimo: organização e contagem de usos. */
function prismaFalso(opcoes: { ligada?: boolean; limite?: number | null; usados?: number } = {}) {
  const usos: unknown[] = [];
  const guardadas = new Map<string, { conteudo: unknown; createdAt: Date }>();
  return {
    usos,
    guardadas,
    organization: {
      findUnique: jest.fn(async () => ({ iaLigada: opcoes.ligada ?? true, iaLimiteDiario: opcoes.limite ?? null, name: "Cliente" })),
    },
    iaUso: {
      count: jest.fn(async () => (opcoes.usados ?? 0) + usos.length),
      create: jest.fn(async ({ data }: { data: unknown }) => {
        usos.push(data);
        return data;
      }),
    },
    iaRespostaGuardada: {
      findUnique: jest.fn(async ({ where }: { where: { organizationId_recurso_chave: { chave: string } } }) => {
        const g = guardadas.get(where.organizationId_recurso_chave.chave);
        return g ? { ...g } : null;
      }),
      upsert: jest.fn(async ({ where, create }: { where: { organizationId_recurso_chave: { chave: string } }; create: { conteudo: unknown } }) => {
        const g = { conteudo: create.conteudo, createdAt: new Date() };
        guardadas.set(where.organizationId_recurso_chave.chave, g);
        return g;
      }),
    },
    campaign: { findMany: jest.fn(async () => []) },
  };
}

function modeloFalso(respostas: (Partial<RespostaDoModelo> | Error)[]): ModeloDeIa & { pedidos: PedidoAoModelo[] } {
  const pedidos: PedidoAoModelo[] = [];
  return {
    nome: "modelo-de-teste",
    pedidos,
    gera: jest.fn(async (pedido: PedidoAoModelo) => {
      pedidos.push(pedido);
      const proxima = respostas.shift();
      if (proxima instanceof Error) throw proxima;
      return { texto: "", chamadas: [], partes: [], tokensEntrada: 10, tokensSaida: 5, ...proxima };
    }),
  };
}

const pedido: PedidoAoModelo = { sistema: "s", conteudos: [{ role: "user", parts: [{ text: "oi" }] }] };

describe("IaService", () => {
  it("sem chave, recusa sem chamar nada", async () => {
    const servico = new IaService(prismaFalso() as never, null);
    await expect(servico.gera("org", "chat", pedido)).rejects.toMatchObject({ motivo: "sem_chave" });
  });

  it("desligada no cliente, recusa", async () => {
    const modelo = modeloFalso([{ texto: "x" }]);
    const servico = new IaService(prismaFalso({ ligada: false }) as never, modelo);
    await expect(servico.gera("org", "chat", pedido)).rejects.toMatchObject({ motivo: "desligada" });
    expect(modelo.gera).not.toHaveBeenCalled();
  });

  it("registra cada pedido com os tokens", async () => {
    const prisma = prismaFalso();
    const servico = new IaService(prisma as never, modeloFalso([{ texto: "resposta" }]));
    const r = await servico.gera("org", "relatorio", pedido);
    expect(r.texto).toBe("resposta");
    expect(prisma.usos).toEqual([
      expect.objectContaining({ organizationId: "org", recurso: "relatorio", resultado: "ok", tokensEntrada: 10, tokensSaida: 5 }),
    ]);
  });

  it("para de chamar o Google até a meia-noite do Pacífico depois de estourar a cota do dia", async () => {
    const modelo = modeloFalso([new FalhaDoModelo("cota_por_dia", "429 PerDay")]);
    const prisma = prismaFalso();
    const servico = new IaService(prisma as never, modelo);
    await expect(servico.gera("org", "chat", pedido)).rejects.toMatchObject({ motivo: "pausada" });
    await expect(servico.gera("org", "chat", pedido)).rejects.toMatchObject({ motivo: "pausada" });
    expect(modelo.gera).toHaveBeenCalledTimes(1);
    expect(prisma.usos).toEqual([expect.objectContaining({ resultado: "cota" })]);
    expect((await servico.situacao("org")).pausadaAte).not.toBeNull();
  });

  it("respeita o limite diário do cliente", async () => {
    const servico = new IaService(prismaFalso({ limite: 2, usados: 2 }) as never, modeloFalso([{ texto: "x" }]));
    await expect(servico.gera("org", "chat", pedido)).rejects.toBeInstanceOf(IaIndisponivel);
  });
});

const metricasDeExemplo: Metricas = {
  cliquesNoAnuncio: null,
  cliquesNoLink: 40,
  chegouAoWhatsApp: 12,
  conversas: 30,
  conversasDeAnuncio: 20,
  conversasDeLink: 4,
  conversasRastreadas: 24,
  conversasDiretas: 6,
  foraDasMetricas: 2,
  clientes: 5,
  clientesDeAnuncio: 4,
  vendasConfirmadas: 3,
  receitaConfirmadaCentavos: 450_000,
  vendasAConfirmar: 1,
  investidoCentavos: 100_000,
  investidoPorPlataforma: { META: 0, GOOGLE: 100_000 },
  custoPorConversaCentavos: 5_000,
  custoPorClienteCentavos: 25_000,
  conversasSegundoAMeta: null,
};

describe("chat", () => {
  it("confere o período pedido pela IA", () => {
    expect(periodoValido({ de: "2026-11-01", ate: "2026-11-30" }, "2026-12-02")).toEqual({ de: "2026-11-01", ate: "2026-11-30" });
    expect(periodoValido({ de: "2026-11-01", ate: "2027-01-30" }, "2026-12-02")).toEqual({ de: "2026-11-01", ate: "2026-12-02" });
    expect(periodoValido({ de: "2026-12-01", ate: "2026-11-01" }, "2026-12-02")).toBeNull();
    expect(periodoValido({ de: "2024-01-01", ate: "2026-11-01" }, "2026-12-02")).toBeNull();
    expect(periodoValido({ de: "ontem", ate: "hoje" }, "2026-12-02")).toBeNull();
  });

  it("entrega dinheiro em reais e 'sem dado' no lugar de nulo", () => {
    const { dados } = metricasParaAIa(metricasDeExemplo);
    expect(dados["Investido"]).toBe("R$ 1.000,00".replace(" ", " "));
    expect(dados["Cliques no anúncio"]).toBe("sem dado");
    expect(JSON.stringify(dados)).not.toMatch(/Centavos/);
  });

  it("chama a função, devolve o resultado à IA e mostra os números consultados", async () => {
    const modelo = modeloFalso([
      { chamadas: [{ nome: "metricas_do_periodo", argumentos: { de: "2026-11-01", ate: "2026-11-30" } }], partes: [{ text: "" }] },
      { texto: "Foram 30 conversas em novembro." },
    ]);
    const metricas = { doPeriodo: jest.fn(async () => ({ ...metricasDeExemplo, periodo: { de: "2026-11-01", ate: "2026-11-30" } })) };
    const prisma = prismaFalso();
    const chat = new ChatService(new IaService(prisma as never, modelo), metricas as never, prisma as never);

    const r = await chat.conversa("org", "Quantas conversas em novembro?");
    expect(r.resposta).toBe("Foram 30 conversas em novembro.");
    expect(r.consultas[0]).toMatchObject({ titulo: "Números", periodo: { de: "2026-11-01", ate: "2026-11-30" } });
    const segunda = modelo.pedidos[1].conteudos.at(-1)!;
    expect(JSON.stringify(segunda)).toContain('"Conversas (contatos novos)":"30"');
    expect(prisma.usos).toHaveLength(2);
  });

  it("sem IA, devolve o motivo e nenhuma resposta", async () => {
    const prisma = prismaFalso();
    const chat = new ChatService(new IaService(prisma as never, null), {} as never, prisma as never);
    expect(await chat.conversa("org", "oi")).toEqual({ resposta: null, motivo: "sem_chave", consultas: [] });
  });
});

describe("análises", () => {
  it("só aceita blocos completos, até quatro", () => {
    const bloco = { titulo: "t", observacao: "o", interpretacao: "i", impacto: "m", decisao: "d" };
    expect(blocosValidos(JSON.stringify({ blocos: [bloco, { ...bloco, decisao: "" }, { titulo: "x" }] }))).toEqual([bloco]);
    expect(blocosValidos("não é json")).toEqual([]);
    expect(blocosValidos(JSON.stringify({ blocos: Array(6).fill(bloco) }))).toHaveLength(4);
  });

  it("só aceita ações da lista e troca exclamação por ponto", () => {
    const texto = JSON.stringify({
      itens: [
        { texto: "Responda os 3 contatos!", acao: "conversas" },
        { texto: "Abra o site", acao: "http://x" },
      ],
    });
    expect(itensValidos(texto)).toEqual([{ texto: "Responda os 3 contatos.", acao: "conversas" }]);
  });

  it("o período anterior tem o mesmo tamanho", () => {
    expect(periodoAnterior({ de: "2026-11-03", ate: "2026-12-02" })).toEqual({ de: "2026-10-04", ate: "2026-11-02" });
    expect(periodoAnterior({ de: "2026-12-02", ate: "2026-12-02" })).toEqual({ de: "2026-12-01", ate: "2026-12-01" });
  });

  it("guarda a análise: os mesmos dados não gastam outro pedido", async () => {
    const bloco = { titulo: "t", observacao: "o", interpretacao: "i", impacto: "m", decisao: "d" };
    const modelo = modeloFalso([{ texto: JSON.stringify({ blocos: [bloco] }) }]);
    const prisma = prismaFalso();
    const analises = new AnalisesService(new IaService(prisma as never, modelo), {} as never, prisma as never);
    const dados = "Leads: 30. Vendas: 3. Investido: R$ 1.000,00.";

    const primeira = await analises.analiseDoRelatorio("org", dados);
    const segunda = await analises.analiseDoRelatorio("org", dados);
    expect(primeira.blocos).toEqual([bloco]);
    expect(segunda.blocos).toEqual([bloco]);
    expect(modelo.gera).toHaveBeenCalledTimes(1);
  });

  it("falha da IA não fica guardada", async () => {
    const modelo = modeloFalso([{ texto: "lixo" }, { texto: JSON.stringify({ blocos: [{ titulo: "t", observacao: "o", interpretacao: "i", impacto: "m", decisao: "d" }] }) }]);
    const prisma = prismaFalso();
    const analises = new AnalisesService(new IaService(prisma as never, modelo), {} as never, prisma as never);
    expect((await analises.analiseDoRelatorio("org", "dados do relatório aqui")).motivo).toBe("falha");
    expect((await analises.analiseDoRelatorio("org", "dados do relatório aqui")).blocos).toHaveLength(1);
  });
});

describe("corrigePlural", () => {
  it("corrige 1 com palavra no plural e mantém o resto", () => {
    expect(corrigePlural("chegaram 1 conversas de anúncio")).toBe("chegaram 1 conversa de anúncio");
    expect(corrigePlural("para 1 conversas, 11 conversas e 21 clientes")).toBe("para 1 conversa, 11 conversas e 21 clientes");
    expect(corrigePlural("Uma vendas e 1,1 dias")).toBe("Uma venda e 1,1 dias");
    expect(corrigePlural("1 conversa")).toBe("1 conversa");
  });
});
