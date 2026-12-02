import { parametrosDoPeriodo, periodoDaChave, periodoNaFrase, resolvePeriodo } from "./periodo-global-calculo";

const HOJE = "2026-12-02";

describe("resolvePeriodo", () => {
  it("sem nada, são os últimos 30 dias", () => {
    const p = resolvePeriodo({}, undefined, HOJE);
    expect(p).toMatchObject({ chave: "30", de: "2026-11-03", ate: HOJE, dias: 30, consulta: "de=2026-11-03&ate=2026-12-02" });
  });

  it("o endereço manda sobre o cookie", () => {
    expect(resolvePeriodo({ periodo: "7" }, "90", HOJE).chave).toBe("7");
    expect(resolvePeriodo({}, "90", HOJE).chave).toBe("90");
  });

  it("aceita o ?days= antigo e o cookie antigo em número", () => {
    expect(resolvePeriodo({ days: "1" }, undefined, HOJE).chave).toBe("hoje");
    expect(resolvePeriodo({}, "7", HOJE).chave).toBe("7");
  });

  it("este mês vai do dia 1 até hoje; mês anterior é o mês inteiro, virada de ano inclusa", () => {
    expect(periodoDaChave("mes", HOJE)).toMatchObject({ de: "2026-12-01", ate: HOJE, dias: 2 });
    expect(periodoDaChave("mes-anterior", HOJE)).toMatchObject({ de: "2026-11-01", ate: "2026-11-30", dias: 30, rotulo: "Novembro de 2026" });
    expect(periodoDaChave("mes-anterior", "2027-01-15")).toMatchObject({ de: "2026-12-01", ate: "2026-12-31" });
  });

  it("personalizado: fim no futuro para em hoje, datas inválidas ou invertidas são ignoradas", () => {
    expect(resolvePeriodo({ de: "2026-11-10", ate: "2026-11-20" }, undefined, HOJE)).toMatchObject({
      chave: "personalizado",
      dias: 11,
      rotulo: "10/11 a 20/11",
      valorDoCookie: "2026-11-10_2026-11-20",
    });
    expect(resolvePeriodo({ de: "2026-11-25", ate: "2027-02-01" }, undefined, HOJE).ate).toBe(HOJE);
    expect(resolvePeriodo({ de: "2026-11-20", ate: "2026-11-10" }, undefined, HOJE).chave).toBe("30");
    expect(resolvePeriodo({ de: "2026-02-31", ate: "2026-03-01" }, undefined, HOJE).chave).toBe("30");
  });

  it("um intervalo igual a uma chave volta a ser a chave", () => {
    expect(resolvePeriodo({ de: "2026-11-01", ate: "2026-11-30" }, undefined, HOJE).chave).toBe("mes-anterior");
    expect(resolvePeriodo({ de: "2026-12-01", ate: "2026-12-31" }, undefined, HOJE).chave).toBe("mes");
  });

  it("o cookie personalizado volta como personalizado", () => {
    expect(resolvePeriodo({}, "2026-11-10_2026-11-20", HOJE)).toMatchObject({ chave: "personalizado", de: "2026-11-10" });
  });

  it("parâmetros de endereço: chave ou de/ate", () => {
    expect(parametrosDoPeriodo({ chave: "mes", de: "x", ate: "y" })).toEqual({ periodo: "mes" });
    expect(parametrosDoPeriodo({ chave: "personalizado", de: "2026-11-10", ate: "2026-11-20" })).toEqual({ de: "2026-11-10", ate: "2026-11-20" });
  });

  it("o período dentro de uma frase", () => {
    expect(periodoNaFrase(periodoDaChave("hoje", HOJE))).toBe("hoje");
    expect(periodoNaFrase(periodoDaChave("30", HOJE))).toBe("nos últimos 30 dias");
    expect(periodoNaFrase(periodoDaChave("mes", HOJE))).toBe("neste mês");
    expect(periodoNaFrase(periodoDaChave("mes-anterior", HOJE))).toBe("em novembro");
    expect(periodoNaFrase(resolvePeriodo({ de: "2026-11-10", ate: "2026-11-20" }, undefined, HOJE))).toBe("de 10/11 a 20/11");
    expect(periodoNaFrase(resolvePeriodo({ de: "2026-11-10", ate: "2026-11-10" }, undefined, HOJE))).toBe("em 10/11");
  });
});
