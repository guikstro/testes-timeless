import { fraseDoConteudo } from "./frase-do-conteudo";

const junta = (f: { antes: string; destaque: string; depois: string }) => `${f.antes}${f.destaque}${f.depois}`;

describe("frase de Conteúdo", () => {
  it("abre pelas conversas e aponta a melhor publicação", () => {
    const f = fraseDoConteudo(
      { publicacoes: 6, alcance: 12000, visualizacoes: 30500, conversas: 4 },
      { publicadoEm: "2026-12-03T10:00:00Z", conversas: 3 },
      "nos últimos 30 dias",
    );
    expect(junta(f)).toBe("O Instagram trouxe 4 conversas no WhatsApp nos últimos 30 dias.");
    expect(f.apoio).toBe("6 publicações e 30.500 visualizações. A que mais trouxe gente foi a de 03/12, com 3 conversas.");
  });

  it("sem conversa, fala do alcance", () => {
    const f = fraseDoConteudo({ publicacoes: 1, alcance: 1, visualizacoes: 1, conversas: 0 }, null, "hoje");
    expect(junta(f)).toBe("Suas publicações chegaram a 1 conta hoje, e ninguém chamou no WhatsApp por elas ainda.");
    expect(f.apoio).toBe("1 publicação e 1 visualização.");
  });

  it("sem nada publicado, diz isso", () => {
    const f = fraseDoConteudo({ publicacoes: 0, alcance: 0, visualizacoes: 0, conversas: 0 }, null, "nos últimos 7 dias");
    expect(junta(f)).toBe("Nenhuma publicação nos últimos 7 dias.");
  });
});
