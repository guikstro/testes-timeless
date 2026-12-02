import { conversaMaisUrgente } from "./urgente";
import type { ItemDaCaixa } from "./tipos";

const item = (id: string, esperando: number | null, quando: string): ItemDaCaixa => ({
  id: `c-${id}`,
  lead: { id, name: null, normalizedPhone: "5585999999999", status: "NEW", disqualifiedAt: null },
  lastMessage: { direction: "INBOUND", text: "oi", timestamp: quando },
  unreadCount: 0,
  awaitingReply: esperando !== null,
  esperandoHaSegundos: esperando,
});

describe("conversaMaisUrgente", () => {
  it("abre quem espera há mais tempo", () => {
    expect(
      conversaMaisUrgente([
        item("a", 600, "2026-12-02T10:00:00Z"),
        item("b", 7200, "2026-12-01T10:00:00Z"),
        item("c", null, "2026-12-02T12:00:00Z"),
      ]),
    ).toBe("b");
  });

  it("sem ninguém esperando, abre a mais recente", () => {
    expect(conversaMaisUrgente([item("a", null, "2026-12-01T10:00:00Z"), item("c", null, "2026-12-02T12:00:00Z")])).toBe("c");
  });

  it("caixa vazia não abre nada", () => {
    expect(conversaMaisUrgente([])).toBeNull();
  });
});
