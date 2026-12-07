import { AcompanhamentoService, combinacaoValida, dataValida, linkValido } from "./acompanhamento.service";

describe("acompanhamento", () => {
  it("aceita só datas reais no formato AAAA-MM-DD", () => {
    expect(dataValida("2026-12-08")?.toISOString()).toBe("2026-12-08T00:00:00.000Z");
    expect(dataValida("2026-02-30")).toBeNull();
    expect(dataValida("08/12/2026")).toBeNull();
  });

  it("aceita só links http e https", () => {
    expect(linkValido("https://exemplo.com.br/servicos")).toBe("https://exemplo.com.br/servicos");
    expect(linkValido("javascript:alert(1)")).toBeNull();
    expect(linkValido("")).toBeNull();
  });

  it("nota em qualquer trilha, entrega só no site, post só no Instagram", () => {
    expect(combinacaoValida("TRAFEGO", "NOTA")).toBe(true);
    expect(combinacaoValida("SITE", "ENTREGA")).toBe(true);
    expect(combinacaoValida("TRAFEGO", "ENTREGA")).toBe(false);
    expect(combinacaoValida("INSTAGRAM", "POST")).toBe(true);
    expect(combinacaoValida("SITE", "POST")).toBe(false);
  });

  it("recusa entrega sem título e link que não abre", async () => {
    const prisma = { registroDeAcompanhamento: { create: jest.fn() } };
    const service = new AcompanhamentoService(prisma as never);
    await expect(service.cria("o1", "u1", { trilha: "SITE", tipo: "ENTREGA", texto: "Feito", data: "2026-12-08" })).rejects.toThrow("título");
    await expect(
      service.cria("o1", "u1", { trilha: "SITE", tipo: "ENTREGA", titulo: "Página", texto: "Feito", data: "2026-12-08", link: "ftp://x" }),
    ).rejects.toThrow("https");
    expect(prisma.registroDeAcompanhamento.create).not.toHaveBeenCalled();
  });

  it("nota não guarda situação", async () => {
    const create = jest.fn().mockImplementation(({ data }) => ({ ...data, id: "r1", createdAt: new Date(), updatedAt: new Date() }));
    const service = new AcompanhamentoService({ registroDeAcompanhamento: { create } } as never);
    const r = await service.cria("o1", "u1", { trilha: "TRAFEGO", tipo: "NOTA", texto: "Pausamos um anúncio", data: "2026-12-08", situacao: "PRONTO" });
    expect(r.situacao).toBeNull();
    expect(r.data).toBe("2026-12-08");
  });
});
