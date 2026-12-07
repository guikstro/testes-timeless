import { CONEXOES_EM_BREVE, conexoesEmBreve } from "./em-breve";

describe("conexoesEmBreve", () => {
  it("mostra todas para quem recebe contatos", () => {
    expect(conexoesEmBreve(true)).toHaveLength(CONEXOES_EM_BREVE.length);
  });

  it("tira agenda, pagamento e CRM de quem trabalha só com presença local", () => {
    const nomes = conexoesEmBreve(false).map((c) => c.nome);
    expect(nomes).toEqual(["TikTok Ads", "Google Meu Negócio", "Google Planilhas"]);
  });

  it("escreve cada item como frase, sem exclamação", () => {
    for (const c of CONEXOES_EM_BREVE) {
      expect(c.oQueFaz.endsWith(".")).toBe(true);
      expect(c.oQueFaz).not.toContain("!");
    }
  });
});
