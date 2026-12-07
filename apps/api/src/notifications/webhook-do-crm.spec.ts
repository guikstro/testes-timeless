import { createHmac } from "crypto";
import { assinatura, eventoDoCrm, motivoParaRecusarUrl } from "./webhook-do-crm";

describe("webhook do CRM", () => {
  it("traduz os avisos internos nos eventos do CRM", () => {
    expect(eventoDoCrm("lead.created")).toBe("contato.novo");
    expect(eventoDoCrm("lead.qualified")).toBe("contato.qualificado");
    expect(eventoDoCrm("lead.stage_changed", "MEETING_SCHEDULED")).toBe("contato.reuniao_marcada");
    expect(eventoDoCrm("lead.won")).toBe("contato.virou_cliente");
    expect(eventoDoCrm("message.received")).toBeNull();
  });

  it("assina o corpo cru com HMAC SHA-256", () => {
    const corpo = '{"evento":"teste"}';
    expect(assinatura("segredo", corpo)).toBe(`sha256=${createHmac("sha256", "segredo").update(corpo).digest("hex")}`);
  });

  it("recusa endereço sem https ou interno em produção", () => {
    expect(motivoParaRecusarUrl("https://crm.exemplo.com/hook", true)).toBeNull();
    expect(motivoParaRecusarUrl("http://crm.exemplo.com/hook", true)).toMatch(/https/);
    expect(motivoParaRecusarUrl("https://localhost/hook", true)).toMatch(/interno/);
    expect(motivoParaRecusarUrl("https://10.0.0.5/hook", true)).toMatch(/interno/);
    expect(motivoParaRecusarUrl("https://usuario:senha@crm.exemplo.com", true)).toMatch(/senha/);
    expect(motivoParaRecusarUrl("http://localhost:4000/hook", false)).toBeNull();
    expect(motivoParaRecusarUrl("isso não é url", true)).toMatch(/inválido/);
  });
});
