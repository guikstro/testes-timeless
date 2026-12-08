import { SECOES, abaAtual, abasVisiveis, secaoDoCaminho } from "./secoes";

const secao = (chave: string) => SECOES.find((s) => s.chave === chave)!;
const dono = { areas: null, foco: "LEADS" as const, impersonating: false };

describe("as áreas do menu", () => {
  it("são Início, Vendas, Anúncios, Acompanhamento, Conteúdo e Ajustes", () => {
    expect(SECOES.map((s) => s.rotulo)).toEqual(["Início", "Vendas", "Anúncios", "Acompanhamento", "Conteúdo", "Ajustes"]);
  });

  it("o cliente que só acompanha vê as vendas confirmadas e não vê Ajustes", () => {
    const cliente = {
      areas: ["dashboard", "campanhas", "vendas", "acompanhamento"],
      foco: "LEADS" as const,
      impersonating: false,
      soAcompanha: true,
    };
    expect(abasVisiveis(secao("vendas"), cliente).map((a) => a.rotulo)).toEqual(["Vendas"]);
    expect(abasVisiveis(secao("acompanhamento"), cliente).map((a) => a.rotulo)).toEqual(["Acompanhamento"]);
    expect(abasVisiveis(secao("ajustes"), cliente)).toEqual([]);
  });

  it("põe cada tela na área certa", () => {
    expect(secaoDoCaminho("/dashboard")?.chave).toBe("inicio");
    expect(secaoDoCaminho("/relatorio")?.chave).toBe("inicio");
    expect(secaoDoCaminho("/vendas/contato/abc")?.chave).toBe("vendas");
    expect(secaoDoCaminho("/vendas/conversas")?.chave).toBe("vendas");
    expect(secaoDoCaminho("/anuncios/verba")?.chave).toBe("anuncios");
    expect(secaoDoCaminho("/anuncios/links/abc")?.chave).toBe("anuncios");
    expect(secaoDoCaminho("/conteudo")?.chave).toBe("conteudo");
    expect(secaoDoCaminho("/ajustes/conexoes/whatsapp")?.chave).toBe("ajustes");
    expect(secaoDoCaminho("/ajustes/notificacoes")?.chave).toBe("ajustes");
    expect(secaoDoCaminho("/clientes")).toBeNull();
  });

  it("marca a aba mais específica", () => {
    const vendas = abasVisiveis(secao("vendas"), dono);
    expect(abaAtual("/vendas/conversas", vendas)?.rotulo).toBe("Conversas");
    expect(abaAtual("/vendas", vendas)?.rotulo).toBe("Kanban");
    expect(abaAtual("/vendas/contato/abc", vendas)?.rotulo).toBe("Kanban");
    const ajustes = abasVisiveis(secao("ajustes"), dono);
    expect(abaAtual("/ajustes/conexoes/google", ajustes)?.rotulo).toBe("Conexões");
    expect(abaAtual("/ajustes", ajustes)?.rotulo).toBe("Operação");
    expect(abaAtual("/ajustes", ajustes, "aparencia")?.rotulo).toBe("Marca");
  });

  it("o relatório só aparece para a equipe dentro do cliente", () => {
    expect(abasVisiveis(secao("inicio"), dono).map((a) => a.href)).not.toContain("/relatorio");
    expect(abasVisiveis(secao("inicio"), { ...dono, impersonating: true }).map((a) => a.href)).toContain("/relatorio");
  });

  it("respeita as áreas liberadas e o foco do cliente", () => {
    expect(abasVisiveis(secao("anuncios"), { ...dono, areas: ["campanhas"] }).map((a) => a.href)).toEqual(["/anuncios"]);
    expect(abasVisiveis(secao("anuncios"), { ...dono, areas: ["links"] }).map((a) => a.href)).toEqual(["/anuncios/links"]);
    expect(abasVisiveis(secao("vendas"), { ...dono, areas: ["conversas"] }).map((a) => a.href)).toEqual(["/vendas/conversas"]);
    expect(abasVisiveis(secao("vendas"), { ...dono, foco: "PRESENCA_LOCAL" })).toEqual([]);
    expect(abasVisiveis(secao("anuncios"), { ...dono, foco: "PRESENCA_LOCAL" }).map((a) => a.href)).not.toContain("/anuncios/links");
  });

  it("Conteúdo só entra no menu com a Meta em uso", () => {
    expect(abasVisiveis(secao("conteudo"), dono)).toEqual([]);
    expect(abasVisiveis(secao("conteudo"), { ...dono, metaEmUso: false })).toEqual([]);
    expect(abasVisiveis(secao("conteudo"), { ...dono, metaEmUso: true }).map((a) => a.href)).toEqual(["/conteudo"]);
  });
});

describe("abas de Vendas (Fase 6C)", () => {
  const vendas = SECOES.find((s) => s.chave === "vendas")!;
  it("são três: Conversas, Kanban e Vendas", () => {
    expect(vendas.abas.map((a) => a.rotulo)).toEqual(["Conversas", "Kanban", "Vendas"]);
  });
  it("acende a aba certa em cada endereço", () => {
    expect(abaAtual("/vendas/a-confirmar", vendas.abas)?.rotulo).toBe("Vendas");
    expect(abaAtual("/vendas/confirmadas", vendas.abas)?.rotulo).toBe("Vendas");
    expect(abaAtual("/vendas/conversas", vendas.abas)?.rotulo).toBe("Conversas");
    expect(abaAtual("/vendas/lista", vendas.abas)?.rotulo).toBe("Kanban");
    expect(abaAtual("/vendas", vendas.abas)?.rotulo).toBe("Kanban");
  });
});
