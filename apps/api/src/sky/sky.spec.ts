import {
  aplicaPedido,
  calculaConquistas,
  leSkyGuardada,
  maiorSequencia,
  Medidas,
  METAS,
  PADRAO,
  PecaTrancada,
  PersonalizacaoInvalida,
  personalizacaoSalva,
} from "./pecas";
import { SkyService } from "./sky.service";
import { personalidade } from "../ia/chat.service";

const ZERO: Medidas = {
  diasDeUso: 0,
  maiorSequencia: 0,
  usouEmDezembro: 0,
  googleAds: 0,
  respondidosEm15Min: 0,
  maiorDiaDeRespostas: 0,
  ajustesDeCampanha: 0,
  retornos: 0,
  filaZerada: 0,
  cardsDoMes: 0,
  links: 0,
  conversasPorVoz: 0,
  convites: 0,
  vendas: 0,
  respostaEmUmMinuto: 0,
};

const AGORA = new Date("2026-12-08T15:00:00.000Z");
const porChave = <T extends { chave: string }>(lista: T[], chave: string): T => lista.find((c) => c.chave === chave)!;

describe("Sky: conquistas", () => {
  it("conta zerada: tudo trancado, nada novo para gravar", () => {
    const { conquistas, novasGanhas } = calculaConquistas(ZERO, {}, AGORA);
    expect(conquistas).toHaveLength(Object.keys(METAS).length);
    expect(conquistas.every((c) => !c.liberada && c.feito === 0 && c.ganhaEm === null)).toBe(true);
    expect(novasGanhas).toEqual({});
  });

  it("libera ao atingir a meta e grava quando foi ganha", () => {
    const { conquistas, novasGanhas } = calculaConquistas({ ...ZERO, diasDeUso: 7, links: 3 }, {}, AGORA);
    expect(porChave(conquistas, "cor:nuvem")).toMatchObject({ liberada: true, feito: 7, total: 7, nova: true });
    expect(porChave(conquistas, "acessorio:bone")).toMatchObject({ liberada: true, feito: 3 });
    // 7 de 20 dias: a Noite continua trancada, com o progresso.
    expect(porChave(conquistas, "cor:noite")).toMatchObject({ liberada: false, feito: 7, total: 20 });
    expect(Object.keys(novasGanhas).sort()).toEqual(["acessorio:bone", "cor:nuvem"]);
    expect(novasGanhas["cor:nuvem"]).toBe(AGORA.toISOString());
  });

  it("o progresso não passa do total", () => {
    const { conquistas } = calculaConquistas({ ...ZERO, respondidosEm15Min: 80 }, {}, AGORA);
    expect(porChave(conquistas, "cor:aurora")).toMatchObject({ feito: 50, total: 50, liberada: true });
  });

  it("peça ganha não volta a trancar quando o número cai", () => {
    const ganhas = { "olhos:calma": "2026-11-20T10:00:00.000Z" };
    const { conquistas, novasGanhas } = calculaConquistas({ ...ZERO, filaZerada: 0 }, ganhas, AGORA);
    expect(porChave(conquistas, "olhos:calma")).toMatchObject({ liberada: true, feito: 1, nova: false });
    expect(novasGanhas).toEqual({});
  });

  it("fica Nova por uma semana", () => {
    const ganhas = { "acessorio:gorro": "2026-12-03T10:00:00.000Z", "acessorio:bone": "2026-11-28T10:00:00.000Z" };
    const { conquistas } = calculaConquistas(ZERO, ganhas, AGORA);
    expect(porChave(conquistas, "acessorio:gorro").nova).toBe(true);
    expect(porChave(conquistas, "acessorio:bone").nova).toBe(false);
  });

  it("número estranho conta como zero", () => {
    const { conquistas } = calculaConquistas({ ...ZERO, vendas: -3 }, {}, AGORA);
    expect(porChave(conquistas, "cor:sol").feito).toBe(0);
  });
});

describe("Sky: dias seguidos", () => {
  it("vazio é zero", () => expect(maiorSequencia([])).toBe(0));
  it("um dia é um", () => expect(maiorSequencia(["2026-12-01"])).toBe(1));
  it("conta a maior, ignorando repetidos e a ordem", () => {
    expect(maiorSequencia(["2026-12-03", "2026-12-01", "2026-12-02", "2026-12-02", "2026-12-05", "2026-12-06"])).toBe(3);
  });
  it("atravessa a virada do mês", () => {
    expect(maiorSequencia(["2026-11-29", "2026-11-30", "2026-12-01"])).toBe(3);
  });
});

describe("Sky: trava das peças", () => {
  const nada = new Set<string>();

  it("aceita as peças iniciais", () => {
    expect(aplicaPedido(PADRAO, { cor: "ceu", olhos: "atenta", acessorio: "nenhum" }, nada)).toMatchObject({ cor: "ceu" });
  });

  it("recusa cor, olhos e acessório trancados", () => {
    expect(() => aplicaPedido(PADRAO, { cor: "noite" }, nada)).toThrow(PecaTrancada);
    expect(() => aplicaPedido(PADRAO, { olhos: "feliz" }, nada)).toThrow(PecaTrancada);
    expect(() => aplicaPedido(PADRAO, { acessorio: "coroa" }, nada)).toThrow(PecaTrancada);
  });

  it("recusa as bochechas trancadas, mas deixa desligar", () => {
    expect(() => aplicaPedido(PADRAO, { bochechas: true }, nada)).toThrow(PecaTrancada);
    expect(aplicaPedido({ ...PADRAO, bochechas: true }, { bochechas: false }, nada).bochechas).toBe(false);
  });

  it("aceita a peça ganha", () => {
    const ganhas = new Set(["cor:noite", "acessorio:gorro", "bochechas:sim"]);
    expect(aplicaPedido(PADRAO, { cor: "noite", acessorio: "gorro", bochechas: true }, ganhas)).toMatchObject({
      cor: "noite",
      acessorio: "gorro",
      bochechas: true,
    });
  });

  it("recusa valor que não existe", () => {
    expect(() => aplicaPedido(PADRAO, { cor: "rosa" }, nada)).toThrow(PersonalizacaoInvalida);
    expect(() => aplicaPedido(PADRAO, { tom: "grosseira" }, nada)).toThrow(PersonalizacaoInvalida);
    expect(() => aplicaPedido(PADRAO, { movimento: "sim" }, nada)).toThrow(PersonalizacaoInvalida);
  });

  it("nome e tratamento: limpos, curtos, nome vazio volta a Sky", () => {
    const p = aplicaPedido(PADRAO, { nome: "  <Nuvi>  ", tratamento: "Dr.   Quezado" }, nada);
    expect(p.nome).toBe("Nuvi");
    expect(p.tratamento).toBe("Dr. Quezado");
    expect(aplicaPedido(PADRAO, { nome: "   " }, nada).nome).toBe("Sky");
    expect(aplicaPedido(PADRAO, { nome: "x".repeat(40) }, nada).nome).toHaveLength(16);
  });

  it("o salvo com peça que não está liberada volta ao padrão", () => {
    const salvo = { cor: "noite", olhos: "feliz", acessorio: "inexistente", bochechas: true, nome: 3, tom: "detalhada" };
    expect(personalizacaoSalva(salvo, nada)).toEqual({ ...PADRAO, tom: "detalhada" });
    expect(personalizacaoSalva(null, nada)).toEqual(PADRAO);
  });

  it("lê a coluna com desconfiança", () => {
    const lida = leSkyGuardada({ ganhas: { "cor:noite": "2026-12-01T00:00:00Z", "cor:falsa": "x", "olhos:feliz": "ontem" }, registros: { cardsDoMes: 2, retornos: -1 } });
    expect(lida.ganhas).toEqual({ "cor:noite": "2026-12-01T00:00:00Z" });
    expect(lida.registros).toEqual({ cardsDoMes: 2 });
    expect(leSkyGuardada("lixo").ganhas).toEqual({});
  });
});

describe("Sky: PATCH pelo serviço", () => {
  function servico(sky: unknown) {
    const update = jest.fn().mockResolvedValue({});
    const prisma = {
      organization: { findUnique: jest.fn().mockResolvedValue({ sky, timezone: "America/Fortaleza", googleAdsConexao: null }), update },
    };
    const s = new SkyService(prisma as never);
    // As metas não importam aqui: só o que já está gravado como ganho.
    jest.spyOn(s, "medidas").mockResolvedValue(ZERO);
    return { s, update };
  }

  it("recusa peça trancada e não grava nada", async () => {
    const { s, update } = servico(null);
    await expect(s.atualiza("org", { cor: "aurora" })).rejects.toBeInstanceOf(PecaTrancada);
    expect(update).not.toHaveBeenCalled();
  });

  it("grava a peça ganha junto com o resto do que está salvo", async () => {
    const guardada = { ganhas: { "cor:aurora": "2026-12-01T00:00:00.000Z" }, registros: { cardsDoMes: 1 } };
    const { s, update } = servico(guardada);
    const p = await s.atualiza("org", { cor: "aurora", nome: "Nuvem" });
    expect(p).toMatchObject({ cor: "aurora", nome: "Nuvem" });
    const gravado = update.mock.calls[0][0].data.sky;
    expect(gravado.personalizacao.cor).toBe("aurora");
    expect(gravado.registros).toEqual({ cardsDoMes: 1 });
    expect(gravado.ganhas).toEqual(guardada.ganhas);
  });
});

describe("Sky: jeito no prompt do chat", () => {
  it("nome, jeito e tratamento entram na instrução", () => {
    const linhas = personalidade({ nome: "Nuvi", tom: "detalhada", tratamento: "Dr. Quezado" }).join("\n");
    expect(linhas).toContain("Seu nome é Nuvi");
    expect(linhas).toContain("até 8 frases");
    expect(linhas).toContain('"Dr. Quezado"');
  });

  it("sem tratamento, não inventa um", () => {
    const linhas = personalidade({ nome: "Sky", tom: "direta", tratamento: "" }).join("\n");
    expect(linhas).toContain("até 3 frases");
    expect(linhas).not.toContain("Chame a pessoa");
  });
});
