import { focoMostra, temLeads, temPresencaLocal } from "./foco";
import { telaInicial } from "./areas";

describe("foco do cliente", () => {
  it("presença local tira do caminho o que é de lead", () => {
    expect(focoMostra("PRESENCA_LOCAL", "/vendas")).toBe(false);
    expect(focoMostra("PRESENCA_LOCAL", "/vendas/conversas")).toBe(false);
    expect(focoMostra("PRESENCA_LOCAL", "/vendas/contato/abc")).toBe(false);
    expect(focoMostra("PRESENCA_LOCAL", "/anuncios/links")).toBe(false);
    expect(focoMostra("PRESENCA_LOCAL", "/anuncios")).toBe(true);
    expect(focoMostra("PRESENCA_LOCAL", "/dashboard")).toBe(true);
    expect(focoMostra("PRESENCA_LOCAL", "/ajustes/conexoes/google")).toBe(true);
    expect(focoMostra("PRESENCA_LOCAL", "/ajustes/conexoes/whatsapp")).toBe(false);
    expect(focoMostra("PRESENCA_LOCAL", "/ajustes/conexoes")).toBe(true);
  });

  it("entende os caminhos antigos", () => {
    expect(focoMostra("PRESENCA_LOCAL", "/conversas")).toBe(false);
    expect(focoMostra("PRESENCA_LOCAL", "/leads/abc")).toBe(false);
    expect(focoMostra("PRESENCA_LOCAL", "/integrations/whatsapp")).toBe(false);
  });

  it("leads e os dois mostram tudo", () => {
    expect(focoMostra("LEADS", "/vendas/conversas")).toBe(true);
    expect(focoMostra("AMBOS", "/vendas")).toBe(true);
    expect(focoMostra(undefined, "/vendas")).toBe(true);
  });

  it("quem tem o quê", () => {
    expect([temLeads("LEADS"), temPresencaLocal("LEADS")]).toEqual([true, false]);
    expect([temLeads("PRESENCA_LOCAL"), temPresencaLocal("PRESENCA_LOCAL")]).toEqual([false, true]);
    expect([temLeads("AMBOS"), temPresencaLocal("AMBOS")]).toEqual([true, true]);
  });

  it("a tela inicial pula o que o foco esconde", () => {
    expect(telaInicial(["conversas", "leads", "campanhas"], "PRESENCA_LOCAL")).toBe("/anuncios");
    expect(telaInicial(["conversas", "campanhas"], "LEADS")).toBe("/vendas/conversas");
  });
});
