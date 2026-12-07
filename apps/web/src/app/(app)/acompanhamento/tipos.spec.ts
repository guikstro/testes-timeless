import { diaDaSemana, diaEMes, fraseDoPeriodo, type Registro } from "./tipos";

const registro = (parte: Partial<Registro>): Registro => ({
  id: Math.random().toString(),
  trilha: "INSTAGRAM",
  tipo: "NOTA",
  titulo: null,
  texto: "x",
  situacao: null,
  link: null,
  data: "2026-12-04",
  ...parte,
});

describe("acompanhamento", () => {
  it("escreve a data curta e com o dia da semana", () => {
    expect(diaEMes("2026-12-04")).toBe("04/12");
    expect(diaDaSemana("2026-12-04")).toBe("sexta, 04/12");
  });

  it("conta só posts publicados e entregas prontas", () => {
    const frase = fraseDoPeriodo(
      "Nos últimos 7 dias",
      [
        registro({ tipo: "POST", situacao: "NO_AR" }),
        registro({ tipo: "POST", situacao: "NO_AR" }),
        registro({ tipo: "POST", situacao: "AGENDADO" }),
        registro({ trilha: "SITE", tipo: "ENTREGA", situacao: "PRONTO" }),
        registro({ trilha: "SITE", tipo: "ENTREGA", situacao: "ANDAMENTO" }),
      ],
      1,
    );
    expect(frase.feito).toEqual(["publicou 2 posts", "entregou 1 ajuste no site"]);
    expect(frase.contatos).toBe("1 contato");
  });

  it("não fala de zero", () => {
    const frase = fraseDoPeriodo("Nos últimos 7 dias", [registro({})], 0);
    expect(frase.feito).toEqual([]);
    expect(frase.contatos).toBeNull();
  });
});
