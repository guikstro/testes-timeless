import { emSilencio, fimDoSilencio, textoDoAviso, textoDoResumo, tipoDoAviso, whatsappValido, emailValido, telefoneLegivel } from "./avisos";

const FUSO = "America/Fortaleza"; // UTC-3, sem horário de verão

describe("avisos", () => {
  it("liga cada acontecimento ao aviso certo", () => {
    expect(tipoDoAviso({ type: "lead.created", title: "" })).toBe("contato_novo");
    expect(tipoDoAviso({ type: "lead.won", title: "" })).toBe("venda");
    expect(tipoDoAviso({ type: "lead.stage_changed", stage: "MEETING_SCHEDULED", title: "" })).toBe("reuniao");
    expect(tipoDoAviso({ type: "lead.stage_changed", stage: "QUALIFIED", title: "" })).toBeNull();
    expect(tipoDoAviso({ type: "sistema.erro", title: "WhatsApp desconectado" })).toBe("whatsapp_caiu");
    expect(tipoDoAviso({ type: "message.received", title: "" })).toBeNull();
  });

  it("silêncio das 22h às 7h no fuso do cliente, e o resumo sai às 7h", () => {
    expect(emSilencio(new Date("2026-12-07T02:00:00Z"), FUSO)).toBe(true); // 23h local
    expect(emSilencio(new Date("2026-12-07T12:00:00Z"), FUSO)).toBe(false); // 9h local
    expect(emSilencio(new Date("2026-12-07T10:00:00Z"), FUSO)).toBe(false); // 7h local
    expect(fimDoSilencio(new Date("2026-12-07T02:30:00Z"), FUSO).toISOString()).toBe("2026-12-07T10:00:00.000Z");
  });

  it("monta o texto com nome, telefone, origem e link, sem emoji nem exclamação", () => {
    const { assunto, texto } = textoDoAviso({
      tipo: "contato_novo",
      cliente: "Quezado",
      contato: {
        nome: "Maria Souza",
        telefone: "+5585999990000",
        fonte: "Google",
        campanha: "Divórcio Fortaleza",
        anuncio: null,
        termo: "advogado divórcio",
        linkNoPainel: "https://painel/vendas/conversas?lead=1",
      },
      ultimaMensagem: "Oi, queria saber o valor",
    });
    expect(assunto).toBe("Quezado: novo contato, Maria Souza");
    expect(texto).toContain("Maria Souza, (85) 99999-0000");
    expect(texto).toContain('De onde veio: Google, campanha Divórcio Fortaleza, pesquisou "advogado divórcio"');
    expect(texto).toContain("Abrir: https://painel/vendas/conversas?lead=1");
    expect(texto).not.toMatch(/!/);
  });

  it("junta vários avisos numa mensagem só", () => {
    const { texto } = textoDoResumo("Quezado", ["Timeless | Quezado: novo contato\nAna", "Timeless | Quezado: novo contato\nBia"]);
    expect(texto).toContain("2 avisos");
    expect(texto).toContain("- novo contato\nAna");
  });

  it("valida e-mail e WhatsApp", () => {
    expect(whatsappValido("(85) 99999-0000")).toBe("5585999990000");
    expect(whatsappValido("123")).toBeNull();
    expect(emailValido(" Contato@Timeless.lat ")).toBe("contato@timeless.lat");
    expect(emailValido("sem-arroba")).toBeNull();
    expect(telefoneLegivel("5585999990000")).toBe("(85) 99999-0000");
  });
});
