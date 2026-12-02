import { caminhoAtual, redirecionamentos } from "./rotas";

/** Aplica os redirects como o Next aplica: o primeiro que casar vence. */
function destino(caminho: string): string {
  for (const r of redirecionamentos()) {
    if (r.source.endsWith("/:caminho*")) {
      const base = r.source.slice(0, -"/:caminho*".length);
      if (caminho.startsWith(`${base}/`)) return r.destination.replace(":caminho*", caminho.slice(base.length + 1));
    } else if (caminho === r.source) {
      return r.destination;
    }
  }
  return caminho;
}

describe("rotas antigas", () => {
  it.each([
    ["/dashboard/meu-painel", "/dashboard?personalizar=1"],
    ["/leads", "/vendas"],
    ["/leads/abc", "/vendas/contato/abc"],
    ["/conversas", "/vendas/conversas"],
    ["/campanhas", "/anuncios"],
    ["/verba", "/anuncios/verba"],
    ["/links", "/anuncios/links"],
    ["/links/xyz", "/anuncios/links/xyz"],
    ["/instagram", "/conteudo"],
    ["/integrations", "/ajustes/conexoes"],
    ["/integrations/whatsapp", "/ajustes/conexoes/whatsapp"],
    ["/settings", "/ajustes"],
    ["/notifications", "/ajustes/notificacoes"],
  ])("%s leva a %s", (antiga, nova) => {
    expect(destino(antiga)).toBe(nova);
  });

  it("não mexe nas rotas que continuam", () => {
    for (const caminho of ["/dashboard", "/vendas", "/relatorio", "/inicio", "/clientes", "/linksx", "/verbas"]) {
      expect(destino(caminho)).toBe(caminho);
    }
  });

  it("são temporários, para poder voltar atrás", () => {
    expect(redirecionamentos().every((r) => r.permanent === false)).toBe(true);
  });

  it("caminhoAtual traduz o antigo e deixa o novo como está", () => {
    expect(caminhoAtual("/leads")).toBe("/vendas");
    expect(caminhoAtual("/leads/1")).toBe("/vendas/contato/1");
    expect(caminhoAtual("/integrations/sales")).toBe("/ajustes/conexoes/sales");
    expect(caminhoAtual("/vendas/conversas")).toBe("/vendas/conversas");
  });
});
