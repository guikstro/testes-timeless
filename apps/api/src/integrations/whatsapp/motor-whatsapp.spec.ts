import { MotorWhatsApp, esperaDaTentativa } from "./motor-whatsapp";

jest.mock("./sessao-no-banco", () => ({
  apagaSessaoDoBanco: jest.fn().mockResolvedValue(undefined),
  carregaSessaoDoBanco: jest.fn(),
  instanciasComSessao: jest.fn().mockResolvedValue([]),
}));

/** O motor com `conecta` trocado por um espião: aqui só importa quando ele religa. */
function motorDeTeste() {
  const motor = new MotorWhatsApp({} as never, {} as never);
  const conecta = jest.spyOn(motor, "conecta").mockResolvedValue(undefined);
  const interno = motor as unknown as {
    aoFechar: (nome: string, instancia: unknown, erro: unknown, jaPareado: boolean) => void;
    pareadas: Set<string>;
    vigia: () => void;
  };
  const queda = (codigo: number | undefined, jaPareado = true) =>
    interno.aoFechar("inst", {}, codigo ? { output: { statusCode: codigo } } : undefined, jaPareado);
  return { motor, conecta, interno, queda };
}

describe("MotorWhatsApp: reconexão", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("espera cresce e para em 2 minutos", () => {
    expect(esperaDaTentativa(1)).toBe(2000);
    expect(esperaDaTentativa(3)).toBe(8000);
    expect(esperaDaTentativa(50)).toBe(120_000);
  });

  it("queda de rede de número pareado religa depois da espera, e tenta de novo se falhar", async () => {
    const { conecta, queda } = motorDeTeste();
    conecta.mockRejectedValueOnce(new Error("rede fora"));

    queda(428);
    expect(conecta).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(2000);
    expect(conecta).toHaveBeenCalledTimes(1);

    // A primeira tentativa falhou: a segunda vem depois de uma espera maior.
    await jest.advanceTimersByTimeAsync(4000);
    expect(conecta).toHaveBeenCalledTimes(2);
  });

  it("não disputa a sessão com outra cópia da API: espera pelo menos 30 s", async () => {
    const { conecta, queda } = motorDeTeste();
    queda(440);

    await jest.advanceTimersByTimeAsync(29_000);
    expect(conecta).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1_000);
    expect(conecta).toHaveBeenCalledTimes(1);
  });

  it("saiu pelo celular ou número bloqueado: não religa nem pela vigilância", async () => {
    const { conecta, interno, queda } = motorDeTeste();
    interno.pareadas.add("inst");

    queda(401);
    await jest.advanceTimersByTimeAsync(300_000);
    interno.vigia();
    expect(conecta).not.toHaveBeenCalled();
  });

  it("QR que ninguém leu (não pareado) não fica gerando QR para sempre", async () => {
    const { conecta, queda } = motorDeTeste();
    queda(408, false);

    await jest.advanceTimersByTimeAsync(300_000);
    expect(conecta).not.toHaveBeenCalled();
  });

  it("a vigilância religa número pareado que ficou sem conexão e sem religação marcada", () => {
    const { conecta, interno } = motorDeTeste();
    interno.pareadas.add("inst");

    interno.vigia();
    expect(conecta).toHaveBeenCalledWith("inst");
  });
});
