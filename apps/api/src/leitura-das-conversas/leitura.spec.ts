import { leiturasValidas, proximaEtapa, textoDaConversa, transcricoesValidas } from "./leitura";

describe("leitura das conversas", () => {
  const ids = new Set(["a", "b"]);

  it("aceita só conversas enviadas e com resumo, e corrige o texto", () => {
    const texto = JSON.stringify({
      leituras: [
        { id: "a", resumo: "Quer saber o preço! Tem 1 conversas", temperatura: "quente", etapa: "QUALIFIED", certeza: 0.9, vendaProvavel: false },
        { id: "x", resumo: "intrusa", temperatura: "frio", etapa: "NEW", certeza: 1, vendaProvavel: false },
        { id: "b", resumo: "", temperatura: "frio", etapa: "NEW", certeza: 1, vendaProvavel: false },
        { id: "a", resumo: "repetida", temperatura: "frio", etapa: "NEW", certeza: 1, vendaProvavel: false },
      ],
    });
    const lidas = leiturasValidas(texto, ids);
    expect(lidas).toHaveLength(1);
    expect(lidas[0].resumo).toBe("Quer saber o preço. Tem 1 conversa");
    expect(lidas[0].etapa).toBe("QUALIFIED");
  });

  it("ignora JSON quebrado e valor absurdo", () => {
    expect(leiturasValidas("não é json", ids)).toEqual([]);
    const [l] = leiturasValidas(
      JSON.stringify({ leituras: [{ id: "a", resumo: "Pagou", temperatura: "quente", etapa: "WON", certeza: 2, vendaProvavel: true, valorEmReais: 99_000_000 }] }),
      ids,
    );
    expect(l.certeza).toBe(1);
    expect(l.valorCentavos).toBeNull();
  });

  it("só anda para frente, nunca para virou cliente e só com certeza", () => {
    expect(proximaEtapa("NEW", { etapa: "QUALIFIED", certeza: 0.9 })).toBe("QUALIFIED");
    expect(proximaEtapa("MEETING_SCHEDULED", { etapa: "QUALIFIED", certeza: 0.9 })).toBeNull();
    expect(proximaEtapa("QUALIFIED", { etapa: "WON", certeza: 1 })).toBeNull();
    expect(proximaEtapa("NEW", { etapa: "QUALIFIED", certeza: 0.5 })).toBeNull();
  });

  it("marca quem falou e corta conversas longas pelas mais recentes", () => {
    const mensagens = Array.from({ length: 50 }, (_, i) => ({
      direcao: (i % 2 ? "OUTBOUND" : "INBOUND") as "INBOUND" | "OUTBOUND",
      texto: `mensagem ${i} ${"x".repeat(150)}`,
      em: new Date(Date.UTC(2026, 11, 1, 10, i)),
    }));
    const texto = textoDaConversa({ id: "a", nome: "Ana", etapa: "NEW", mensagens });
    expect(texto).toContain("mensagem 49");
    expect(texto).not.toContain("mensagem 0 ");
    expect(texto).toMatch(/EQUIPE .*mensagem 49/);
    expect(texto.length).toBeLessThan(2600);
  });
});

describe("áudios na leitura", () => {
  const em = new Date("2026-12-07T10:00:00Z");
  it("usa a transcrição no lugar do rótulo e marca o áudio por ouvir", () => {
    const texto = textoDaConversa({
      id: "a",
      nome: "Ana",
      etapa: "NEW",
      mensagens: [
        { id: "m1", direcao: "INBOUND", texto: "[Áudio]", em, transcricao: "quero saber o preço" },
        { id: "m2", direcao: "INBOUND", texto: "[Áudio]", em, audioPendente: true },
      ],
    });
    expect(texto).toContain("[Áudio] quero saber o preço");
    expect(texto).toContain("[Áudio audio=m2]");
  });

  it("aceita só transcrições de áudios anexados", () => {
    const json = JSON.stringify({ leituras: [], transcricoes: [{ audio: "m2", texto: " oi,  tudo bem " }, { audio: "x", texto: "intruso" }] });
    expect(transcricoesValidas(json, new Set(["m2"]))).toEqual([{ audio: "m2", texto: "oi, tudo bem" }]);
  });
});
