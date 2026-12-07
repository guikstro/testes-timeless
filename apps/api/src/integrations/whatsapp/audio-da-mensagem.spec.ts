import { audioDaMensagem } from "./evento-do-motor";
import { parseEvolutionPayload } from "../../whatsapp-webhook/parse-evolution-payload";

describe("áudio da mensagem", () => {
  it("acha a nota de voz, também dentro de mensagem temporária", () => {
    expect(audioDaMensagem({ audioMessage: { mimetype: "audio/ogg; codecs=opus", seconds: 7 } })).toMatchObject({ seconds: 7 });
    expect(audioDaMensagem({ ephemeralMessage: { message: { audioMessage: { seconds: 3 } } } })).toMatchObject({ seconds: 3 });
    expect(audioDaMensagem({ conversation: "oi" })).toBeNull();
  });

  const evento = (midia: unknown, message: unknown = { audioMessage: {} }) => ({
    event: "messages.upsert",
    instance: "org-1",
    data: { key: { id: "ABC", remoteJid: "5585999990000@s.whatsapp.net" }, messageTimestamp: 1_700_000_000, message, midia },
  });

  it("leva o áudio guardado até o job", () => {
    const resultado = parseEvolutionPayload(evento({ nome: `${"a".repeat(32)}.ogg`, tipo: "audio/ogg", segundos: 7.4 }));
    expect(resultado).toMatchObject({ kind: "message", job: { mediaKind: "audio", midia: { nome: `${"a".repeat(32)}.ogg`, segundos: 7 } } });
  });

  it("descarta nome fora do formato e mídia em mensagem que não é áudio", () => {
    const fora = parseEvolutionPayload(evento({ nome: "../segredo.ogg", tipo: "audio/ogg" }));
    expect(fora && fora.kind === "message" ? fora.job.midia : "x").toBeUndefined();
    const foto = parseEvolutionPayload(evento({ nome: `${"a".repeat(32)}.ogg` }, { imageMessage: {} }));
    expect(foto && foto.kind === "message" ? foto.job.midia : "x").toBeUndefined();
  });
});
