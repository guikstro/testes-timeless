import { fraseDasConexoes } from "./frase-das-conexoes";

describe("frase de Conexões", () => {
  it("diz o que está funcionando e o que não é usado", () => {
    const r = fraseDasConexoes([
      { nome: "WhatsApp", tom: "success" },
      { nome: "Meta Ads", tom: "neutral" },
      { nome: "Google Ads", tom: "success" },
      { nome: "CRM", tom: "neutral" },
    ]);
    expect(r).toEqual({ frase: "WhatsApp e Google Ads estão funcionando.", alerta: false, apoio: "Sem uso: Meta Ads e CRM." });
  });

  it("o que precisa de atenção vem primeiro", () => {
    const r = fraseDasConexoes([
      { nome: "WhatsApp", tom: "danger" },
      { nome: "Google Ads", tom: "success" },
    ]);
    expect(r).toEqual({ frase: "WhatsApp precisa de atenção.", alerta: true, apoio: "Google Ads está funcionando." });
  });

  it("sem nada ligado", () => {
    expect(fraseDasConexoes([{ nome: "WhatsApp", tom: "neutral" }]).frase).toBe("Nenhuma conexão em uso ainda.");
  });
});
