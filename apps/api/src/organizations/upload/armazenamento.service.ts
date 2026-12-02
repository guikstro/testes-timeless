import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { createHash, randomBytes } from "crypto";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import { join, normalize } from "path";
import { ImagemValida } from "./imagem-enviada";

/**
 * Onde as imagens enviadas (logos e fotos de perfil) ficam.
 *
 * Duas casas, escolhidas pelo ambiente:
 * - Supabase Storage, quando `SUPABASE_URL` e `SUPABASE_SERVICE_KEY` existem.
 *   É o caso da produção: o Render grátis não tem disco persistente, e cada
 *   publicação apagava as logos gravadas em pasta.
 * - Pasta local (`UPLOAD_DIR`), no desenvolvimento e enquanto a chave não foi
 *   colada no Render.
 *
 * O bucket é privado: a imagem continua servida por `/uploads/:nome`, que lê
 * daqui. Assim os endereços já gravados no banco não mudam, e a chave do
 * Supabase nunca chega ao navegador.
 */
const PASTA = process.env.UPLOAD_DIR ?? "/app/uploads";

/** Só o que a validação de imagem aceita chega até aqui. */
const TIPO_POR_EXTENSAO: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
};

/** Nome sorteado: 32 hexadecimais e uma extensão conhecida. Nada mais passa. */
const NOME_VALIDO = /^([0-9a-f]{32})\.(png|jpg|webp)$/;

interface Supabase {
  url: string;
  chave: string;
  bucket: string;
}

export function configuracaoDoSupabase(ambiente: NodeJS.ProcessEnv = process.env): Supabase | null {
  const url = ambiente.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const chave = ambiente.SUPABASE_SERVICE_KEY?.trim();
  if (!url || !chave) return null;
  return { url, chave, bucket: ambiente.SUPABASE_STORAGE_BUCKET?.trim() || "uploads" };
}

@Injectable()
export class ArmazenamentoService implements OnModuleInit {
  private readonly logger = new Logger(ArmazenamentoService.name);
  private readonly supabase = configuracaoDoSupabase();
  private bucketPronto: Promise<void> | null = null;

  onModuleInit(): void {
    if (this.supabase) {
      this.logger.log(JSON.stringify({ event: "armazenamento", onde: "supabase", bucket: this.supabase.bucket }));
    } else if (process.env.NODE_ENV === "production") {
      // Aviso e não bloqueio: sem a chave a API sobe igual, só que as imagens
      // somem na próxima publicação, como antes.
      this.logger.warn(
        JSON.stringify({
          event: "armazenamento",
          onde: "pasta",
          aviso: "SUPABASE_URL e SUPABASE_SERVICE_KEY ausentes: logos e fotos se perdem a cada publicação",
        }),
      );
    }
  }

  private cabecalhos(extra: Record<string, string> = {}): Record<string, string> {
    const { chave } = this.supabase!;
    return { Authorization: `Bearer ${chave}`, apikey: chave, ...extra };
  }

  /** Cria o bucket privado na primeira gravação; se já existir, segue. */
  private garanteBucket(): Promise<void> {
    if (!this.bucketPronto) {
      const { url, bucket } = this.supabase!;
      this.bucketPronto = fetch(`${url}/storage/v1/bucket`, {
        method: "POST",
        headers: this.cabecalhos({ "Content-Type": "application/json" }),
        body: JSON.stringify({ id: bucket, name: bucket, public: false, file_size_limit: 2 * 1024 * 1024 }),
      })
        .then(async (resposta) => {
          if (resposta.ok) return;
          const corpo = await resposta.text();
          // 409 ou "already exists": o bucket já está lá.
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

  /**
   * Grava e devolve o nome do arquivo.
   *
   * O nome é sorteado, nunca vindo do cliente: um nome escolhido por quem
   * envia permitiria sobrescrever o arquivo de outra organização, ou escapar
   * da pasta com `../`.
   */
  async guardar(imagem: ImagemValida): Promise<string> {
    const nome = `${randomBytes(16).toString("hex")}.${imagem.extensao}`;

    if (this.supabase) {
      await this.garanteBucket();
      const { url, bucket } = this.supabase;
      const resposta = await fetch(`${url}/storage/v1/object/${bucket}/${nome}`, {
        method: "POST",
        headers: this.cabecalhos({ "Content-Type": TIPO_POR_EXTENSAO[imagem.extensao], "x-upsert": "false" }),
        body: new Uint8Array(imagem.bytes),
      });
      if (!resposta.ok) throw new Error(`upload ${resposta.status} ${(await resposta.text()).slice(0, 200)}`);
      return nome;
    }

    await mkdir(PASTA, { recursive: true });
    await writeFile(join(PASTA, nome), imagem.bytes);
    return nome;
  }

  /**
   * Lê um arquivo, recusando qualquer caminho que não seja um nome simples.
   *
   * A conferência é por formato, e não por normalização: aceitar só
   * hexadecimal mais extensão conhecida elimina de uma vez `..`, barras,
   * bytes nulos e nomes absolutos.
   */
  async ler(nome: string): Promise<{ bytes: Buffer; tipo: string } | null> {
    const casamento = NOME_VALIDO.exec(nome);
    if (!casamento) return null;
    const tipo = TIPO_POR_EXTENSAO[casamento[2]];

    if (this.supabase) {
      const { url, bucket } = this.supabase;
      try {
        const resposta = await fetch(`${url}/storage/v1/object/${bucket}/${casamento[1]}.${casamento[2]}`, {
          headers: this.cabecalhos(),
        });
        if (resposta.ok) return { bytes: Buffer.from(await resposta.arrayBuffer()), tipo };
      } catch (erro) {
        this.logger.warn(JSON.stringify({ event: "leitura_falhou", nome, error: String(erro) }));
      }
      // Sem achar na nuvem, tenta a pasta: cobre o que foi gravado antes da troca.
    }

    const caminho = join(PASTA, `${casamento[1]}.${casamento[2]}`);
    // Cinto e suspensório: mesmo com o formato conferido, o caminho final
    // precisa continuar dentro da pasta.
    if (!normalize(caminho).startsWith(normalize(PASTA))) return null;

    try {
      const bytes = await readFile(caminho);
      return { bytes, tipo };
    } catch {
      return null;
    }
  }

  /**
   * Apaga um arquivo nosso, se a URL apontar para um.
   *
   * Falhar aqui não pode derrubar a troca de logo: o pior caso é um arquivo
   * órfão ocupando alguns quilobytes, e o melhor caso de uma exceção seria o
   * cliente não conseguir trocar a própria marca.
   */
  async apagarPelaUrl(url: string | null): Promise<void> {
    if (!url) return;
    const nome = url.split("/").pop() ?? "";
    if (!NOME_VALIDO.test(nome)) return;

    try {
      if (this.supabase) {
        const { url: base, bucket } = this.supabase;
        await fetch(`${base}/storage/v1/object/${bucket}`, {
          method: "DELETE",
          headers: this.cabecalhos({ "Content-Type": "application/json" }),
          body: JSON.stringify({ prefixes: [nome] }),
        });
      }
      await unlink(join(PASTA, nome)).catch(() => undefined);
    } catch (erro) {
      this.logger.warn(JSON.stringify({ event: "arquivo_orfao", nome, error: String(erro) }));
    }
  }

  /** Etag estável para o navegador não rebaixar a mesma logo toda vez. */
  etagDe(bytes: Buffer): string {
    return `"${createHash("sha1").update(bytes).digest("hex")}"`;
  }
}
