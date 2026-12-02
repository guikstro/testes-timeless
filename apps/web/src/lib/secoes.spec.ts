import { SECOES, abaAtual, abasVisiveis, secaoDoCaminho } from "./secoes";

const secao = (chave: string) => SECOES.find((s) => s.chave === chave)!;
const dono = { areas: null, foco: "LEADS" as const, impersonating: false };

describe("seções do menu", () => {
  it("põe cada tela antiga na seção certa", () => {
    expect(secaoDoCaminho("/dashboard")?.chave).toBe("visao");
    expect(secaoDoCaminho("/dashboard/meu-painel")?.chave).toBe("visao");
    expect(secaoDoCaminho("/leads/abc")?.chave).toBe("contatos");
    expect(secaoDoCaminho("/vendas")?.chave).toBe("contatos");
    expect(secaoDoCaminho("/verba")?.chave).toBe("origens");
    expect(secaoDoCaminho("/integrations/whatsapp")?.chave).toBe("configuracoes");
    expect(secaoDoCaminho("/notifications")).toBeNull();
  });

  it("marca a aba mais específica", () => {
    const abas = abasVisiveis(secao("visao"), dono);
    expect(abaAtual("/dashboard/meu-painel", abas)?.rotulo).toBe("Meu painel");
    expect(abaAtual("/dashboard", abas)?.rotulo).toBe("Resumo");
  });

  it("o relatório só aparece para a equipe dentro do cliente", () => {
    expect(abasVisiveis(secao("visao"), dono).map((a) => a.href)).not.toContain("/relatorio");
    expect(abasVisiveis(secao("visao"), { ...dono, impersonating: true }).map((a) => a.href)).toContain("/relatorio");
  });

  it("respeita as áreas liberadas e o foco do cliente", () => {
    expect(abasVisiveis(secao("origens"), { ...dono, areas: ["campanhas"], metaEmUso: true }).map((a) => a.href)).toEqual(["/instagram", "/campanhas"]);
    expect(abasVisiveis(secao("contatos"), { ...dono, foco: "PRESENCA_LOCAL" })).toEqual([]);
  });

  it("o Instagram só entra no menu com a Meta em uso", () => {
    expect(abasVisiveis(secao("origens"), dono).map((a) => a.href)).not.toContain("/instagram");
    expect(abasVisiveis(secao("origens"), { ...dono, metaEmUso: false }).map((a) => a.href)).not.toContain("/instagram");
    expect(abasVisiveis(secao("origens"), { ...dono, metaEmUso: true }).map((a) => a.href)).toContain("/instagram");
  });
});
