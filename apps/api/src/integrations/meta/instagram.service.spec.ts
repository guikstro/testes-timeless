import { conversasPorPublicacao } from "./instagram.service";

describe("conversas por publicação", () => {
  const h = (horas: number) => new Date(Date.UTC(2026, 11, 1, 12) + horas * 3_600_000);

  it("dá cada conversa à publicação mais recente antes dela, dentro de 48 horas", () => {
    const contagem = conversasPorPublicacao(
      [
        { mediaId: "reels", publicadoEm: h(0) },
        { mediaId: "post", publicadoEm: h(30) },
      ],
      [{ em: h(5) }, { em: h(31) }, { em: h(40) }, { em: h(100) }, { em: h(-3) }],
    );
    expect(contagem.get("reels")).toBe(1);
    expect(contagem.get("post")).toBe(2);
  });
});
