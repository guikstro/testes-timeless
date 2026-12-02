import { estiloValido, folhaDoEstilo, variaveisDoEstilo } from "./estilos";

describe("estilos", () => {
  it("valor desconhecido vira tech, que não muda nada", () => {
    expect(estiloValido("qualquer")).toBe("tech");
    expect(estiloValido(null)).toBe("tech");
    expect(folhaDoEstilo("tech")).toBe("");
    expect(variaveisDoEstilo("tech", false)).toEqual({});
  });

  it("editorial troca a fonte dos títulos e os papéis nos dois temas", () => {
    const folha = folhaDoEstilo("editorial");
    expect(folha).toContain("--font-display:var(--font-serif)");
    expect(folha).toContain("html.dark{");
    expect(variaveisDoEstilo("editorial", true)["--canvas"]).toBe("8 8 8");
  });

  it("quente não mexe na fonte", () => {
    expect(folhaDoEstilo("quente")).not.toContain("--font-display");
    expect(variaveisDoEstilo("quente", false)["--canvas"]).toBe("250 246 240");
  });
});
