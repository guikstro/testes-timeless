import { primeiraRecarga, saldoPorRecargas } from "./saldo-das-contas";

const dia = (d: string) => new Date(`${d}T00:00:00.000Z`);

describe("saldo por recargas", () => {
  it("sem recarga não inventa saldo", () => {
    expect(saldoPorRecargas([], 0)).toBeNull();
  });

  it("desconta só o gasto desde a primeira recarga", () => {
    const recargas = [
      { amountCents: 50_000, paidOn: dia("2026-11-20") },
      { amountCents: 30_000, paidOn: dia("2026-11-05") },
    ];
    expect(primeiraRecarga(recargas)).toEqual(dia("2026-11-05"));
    const saldo = saldoPorRecargas(recargas, 62_000);
    expect(saldo).toEqual({
      recarregadoCentavos: 80_000,
      gastoDesdeCentavos: 62_000,
      saldoCentavos: 18_000,
      desde: "2026-11-05",
      ultimaRecarga: { valorCentavos: 50_000, pagoEm: "2026-11-20" },
    });
  });
});
