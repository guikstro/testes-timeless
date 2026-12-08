import {
  emSilencio,
  fimDoSilencio,
  textoDoAviso,
  textoDoResumo,
  tipoDoAviso,
  whatsappValido,
  emailValido,
  telefoneLegivel,
} from "./avisos";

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

  it("o lembrete de retorno diz o que foi combinado", () => {
    const { assunto, texto } = textoDoAviso({
      tipo: "retorno",
      cliente: "Quezado",
      contato: {
        nome: "Maria",
        telefone: "5585999990000",
        fonte: null,
        campanha: null,
        anuncio: null,
        termo: null,
        linkNoPainel: null,
      },
      proximaAcao: "Retomar o contato",
    });
    expect(assunto).toBe("Quezado: hora de retomar o contato, Maria");
    expect(texto).toContain("Combinado: Retomar o contato");
    expect(texto).not.toMatch(/!/);
  });

  it("junta vários avisos numa mensagem só", () => {
    const { texto } = textoDoResumo("Quezado", [
      "Timeless | Quezado: novo contato\nAna",
      "Timeless | Quezado: novo contato\nBia",
    ]);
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

import { AvisosService } from "./avisos.service";

describe("liberação do WhatsApp dos avisos", () => {
  function servico(liberado: boolean) {
    const criados: { canal: string }[] = [];
    const prisma = {
      destinatarioDeAviso: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: "d1", email: "a@b.com.br", whatsapp: "5585999990000", ativo: true }]),
      },
      organization: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ name: "Cliente", timezone: "America/Fortaleza", avisosWhatsappLiberado: liberado }),
      },
      avisoEnviado: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockImplementation(({ data }) => {
          criados.push({ canal: data.canal });
          return { id: `a${criados.length}` };
        }),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const service = new AvisosService(prisma as never, {} as never, {} as never, {} as never);
    return { service, criados, prisma };
  }
  const entrada = { organizationId: "o1", tipo: "venda" as const, leadId: null, ultimaMensagem: null, unico: "x" };

  it("sem liberação, só o e-mail entra na fila", async () => {
    const { service, criados } = servico(false);
    await (service as unknown as { agenda: (e: typeof entrada) => Promise<void> }).agenda(entrada);
    expect(criados.map((c) => c.canal)).toEqual(["EMAIL"]);
  });

  it("com liberação, e-mail e WhatsApp entram", async () => {
    const { service, criados } = servico(true);
    await (service as unknown as { agenda: (e: typeof entrada) => Promise<void> }).agenda(entrada);
    expect(criados.map((c) => c.canal)).toEqual(["EMAIL", "WHATSAPP"]);
  });

  it("sem liberação, o cliente não cadastra WhatsApp novo", async () => {
    const { service, prisma } = servico(false);
    prisma.destinatarioDeAviso.findMany.mockResolvedValue([]);
    await expect(
      service.salva("o1", [{ nome: "Ana", whatsapp: "(85) 99999-0000", eventos: ["venda"] }]),
    ).rejects.toThrow("ainda não foi liberado");
  });
});
