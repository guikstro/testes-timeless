import { contagem } from "./plural";

describe("contagem", () => {
  it("singular só no um; zero e mais de um no plural", () => {
    expect(contagem(1, "contato", "contatos")).toBe("1 contato");
    expect(contagem(0, "contato", "contatos")).toBe("0 contatos");
    expect(contagem(2, "contato", "contatos")).toBe("2 contatos");
    expect(contagem(1500, "lead", "leads")).toBe("1.500 leads");
  });
});
