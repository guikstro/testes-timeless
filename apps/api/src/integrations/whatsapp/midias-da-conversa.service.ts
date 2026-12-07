import { Injectable, Logger } from "@nestjs/common";
import { randomBytes } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import { join, normalize } from "path";

/** Até onde um áudio é guardado. Uma nota de voz de 10 minutos tem perto de 2 MB. */
export const TAMANHO_MAXIMO_DA_MIDIA = 16 * 1024 * 1024;

const PASTA = join(process.cwd(), "uploads", "midias");
const NOME_VALIDO = /^([a-f0-9]{32})\.(ogg|mp3|m4a|aac|amr|webm)$/;
const EXTENSAO_POR_TIPO: Record<string, string> = {
  "audio/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/aac": "aac",
  "audio/amr": "amr",
  "audio/webm": "webm",
};
const TIPO_POR_EXTENSAO: Record<string, string> = Object.fromEntries(
  Object.entries(EXTENSAO_POR_TIPO).map(([tipo, extensao]) => [extensao, tipo]),
);

/** `audio/ogg; codecs=opus` vira `audio/ogg`; o que não for áudio conhecido vira ogg, o formato do WhatsApp. */
export function extensaoDoAudio(mimetype: string | null | undefined): string {
  const base = (mimetype ?? "").split(";")[0].trim().toLowerCase();
  return EXTENSAO_POR_TIPO[base] ?? "ogg";
}

export function nomeDeMidiaValido(nome: string): boolean {
  return NOME_VALIDO.test(nome);
}

/**
 * Onde ficam os áudios das conversas.
 *
 * Bucket privado à parte (`midias`), separado das logos: conversa de cliente
 * não pode ter endereço público, e a vida útil e o tamanho são outros. Sem
 * Supabase (máquina local), vai para `uploads/midias`. Só a API serve o
 * arquivo, conferindo antes que a mensagem é da organização de quem pede.
 */
@Injectable()
export class MidiasDaConversaService {
  private readonly logger = new Logger(MidiasDaConversaService.name);
  private bucketPronto: Promise<void> | null = null;

  private get supabase(): { url: string; chave: string; bucket: string } | null {
    const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
    const chave = process.env.SUPABASE_SERVICE_KEY?.trim();
    if (!url || !chave) return null;
    return { url, chave, bucket: process.env.SUPABASE_MIDIAS_BUCKET?.trim() || "midias" };
  }

  private cabecalhos(chave: string, extra: Record<string, string> = {}): Record<string, string> {
    return { Authorization: `Bearer ${chave}`, apikey: chave, ...extra };
  }

  private garanteBucket(url: string, chave: string, bucket: string): Promise<void> {
    if (!this.bucketPronto) {
      this.bucketPronto = fetch(`${url}/storage/v1/bucket`, {
        method: "POST",
        headers: this.cabecalhos(chave, { "Content-Type": "application/json" }),
        body: JSON.stringify({ id: bucket, name: bucket, public: false, file_size_limit: TAMANHO_MAXIMO_DA_MIDIA }),
      })
        .then(async (resposta) => {
          if (resposta.ok) return;
          const corpo = await resposta.text();
          if (resposta.status === 409 || /already exists|Duplicate/i.test(corpo)) return;
          throw new Error(`bucket ${bucket}: ${resposta.status} ${corpo.slice(0, 200)}`);
        })
        .catch((erro) => {
          this.bucketPronto = null;
          throw erro;
        });
    }
    return this.bucketPronto;
  }

  /** Grava o áudio e devolve o nome sorteado. */
  async guardar(bytes: Buffer, mimetype: string | null | undefined): Promise<string> {
    if (bytes.length > TAMANHO_MAXIMO_DA_MIDIA) throw new Error("áudio maior que o limite");
    const extensao = extensaoDoAudio(mimetype);
    const nome = `${randomBytes(16).toString("hex")}.${extensao}`;
    const nuvem = this.supabase;

    if (nuvem) {
      await this.garanteBucket(nuvem.url, nuvem.chave, nuvem.bucket);
      const resposta = await fetch(`${nuvem.url}/storage/v1/object/${nuvem.bucket}/${nome}`, {
        method: "POST",
        headers: this.cabecalhos(nuvem.chave, { "Content-Type": TIPO_POR_EXTENSAO[extensao], "x-upsert": "false" }),
        body: new Uint8Array(bytes),
      });
      if (!resposta.ok) throw new Error(`upload ${resposta.status} ${(await resposta.text()).slice(0, 200)}`);
      return nome;
    }

    await mkdir(PASTA, { recursive: true });
    await writeFile(join(PASTA, nome), bytes);
    return nome;
  }

  async ler(nome: string): Promise<{ bytes: Buffer; tipo: string } | null> {
    const casamento = NOME_VALIDO.exec(nome);
    if (!casamento) return null;
    const tipo = TIPO_POR_EXTENSAO[casamento[2]];
    const nuvem = this.supabase;

    if (nuvem) {
      try {
        const resposta = await fetch(`${nuvem.url}/storage/v1/object/${nuvem.bucket}/${nome}`, {
          headers: this.cabecalhos(nuvem.chave),
        });
        if (resposta.ok) return { bytes: Buffer.from(await resposta.arrayBuffer()), tipo };
      } catch (erro) {
        this.logger.warn(JSON.stringify({ event: "midia_leitura_falhou", nome, error: String(erro).slice(0, 160) }));
      }
      return null;
    }

    const caminho = join(PASTA, nome);
    if (!normalize(caminho).startsWith(normalize(PASTA))) return null;
    try {
      return { bytes: await readFile(caminho), tipo };
    } catch {
      return null;
    }
  }
}
