import { vocabularioDe } from "./vocabulario";

describe("vocabulário do negócio", () => {
  it("fala a língua de cada segmento", () => {
    expect(vocabularioDe({ tipoDeNegocio: "Escritório de advocacia trabalhista", oferta: null }).fechados).toBe("Contratos");
    expect(vocabularioDe({ tipoDeNegocio: "Clínica odontológica", oferta: null }).fechados).toBe("Pacientes");
    expect(vocabularioDe({ tipoDeNegocio: "Pizzaria", oferta: null }).fechados).toBe("Pedidos");
    expect(vocabularioDe({ tipoDeNegocio: "Imobiliária", oferta: null }).agendados).toBe("Visitas marcadas");
  });

  it("sem perfil, usa o vocabulário neutro", () => {
    expect(vocabularioDe(null).fechados).toBe("Vendas");
    expect(vocabularioDe({ tipoDeNegocio: "Loja de roupas", oferta: null }).fechados).toBe("Vendas");
  });
});
