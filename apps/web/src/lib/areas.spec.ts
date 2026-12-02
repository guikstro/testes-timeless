import { podeVer, telaInicial } from "./areas";

describe("podeVer", () => {
  const soLeads = ["leads", "conversas"];

  it("sem limite, abre tudo", () => {
    expect(podeVer(null, "/ajustes/conexoes/whatsapp")).toBe(true);
  });

  it("confere também o que fica dentro da área", () => {
    expect(podeVer(soLeads, "/vendas")).toBe(true);
    expect(podeVer(soLeads, "/vendas/contato/abc")).toBe(true);
    expect(podeVer(soLeads, "/vendas/conversas")).toBe(true);
    expect(podeVer(soLeads, "/ajustes/conexoes/whatsapp")).toBe(false);
    expect(podeVer(soLeads, "/anuncios")).toBe(false);
  });

  it("separa conversas do quadro dentro de Vendas", () => {
    expect(podeVer(["conversas"], "/vendas/conversas")).toBe(true);
    expect(podeVer(["conversas"], "/vendas")).toBe(false);
    expect(podeVer(["leads"], "/vendas/conversas")).toBe(false);
    expect(podeVer(["leads"], "/vendas/confirmadas")).toBe(true);
  });

  it("Anúncios abre com campanhas ou com verba; cada sub-seção pede a sua", () => {
    expect(podeVer(["campanhas"], "/anuncios")).toBe(true);
    expect(podeVer(["verba"], "/anuncios")).toBe(true);
    expect(podeVer(["links"], "/anuncios")).toBe(false);
    expect(podeVer(["links"], "/anuncios/links/abc")).toBe(true);
    expect(podeVer(["campanhas"], "/anuncios/verba")).toBe(false);
    expect(podeVer(["verba"], "/anuncios/verba")).toBe(true);
  });

  it("Conteúdo segue as campanhas", () => {
    expect(podeVer(["campanhas"], "/conteudo")).toBe(true);
    expect(podeVer(["leads"], "/conteudo")).toBe(false);
  });

  it("não confunde o relatório com o relatório geral", () => {
    expect(podeVer(["relatorio"], "/relatorio-geral")).toBe(true);
    expect(podeVer(["leads"], "/relatorio")).toBe(false);
  });

  it("Ajustes e o que não é área abrem sempre, menos as conexões", () => {
    expect(podeVer(soLeads, "/ajustes")).toBe(true);
    expect(podeVer(soLeads, "/ajustes/notificacoes")).toBe(true);
    expect(podeVer(soLeads, "/ajustes/conexoes")).toBe(false);
    expect(podeVer(["integracoes"], "/ajustes/conexoes")).toBe(true);
  });

  it("entende os caminhos antigos", () => {
    expect(podeVer(soLeads, "/leads/abc")).toBe(true);
    expect(podeVer(soLeads, "/integrations")).toBe(false);
    expect(podeVer(soLeads, "/settings")).toBe(true);
    expect(podeVer(["campanhas"], "/instagram")).toBe(true);
  });
});

describe("telaInicial", () => {
  it("é a primeira área liberada", () => {
    expect(telaInicial(["links", "leads"])).toBe("/vendas");
    expect(telaInicial(["links"])).toBe("/anuncios/links");
    expect(telaInicial(null)).toBe("/dashboard");
    expect(telaInicial([])).toBe("/ajustes");
  });
});
