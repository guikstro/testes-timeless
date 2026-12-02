import { Injectable, Logger } from "@nestjs/common";
import type { IncomingHttpHeaders } from "http";
import { createHash } from "crypto";

export interface Local {
  cidade: string | null;
  estado: string | null;
  pais: string | null;
}

const UM = (valor: string | string[] | undefined) => (Array.isArray(valor) ? valor[0] : valor)?.trim() || undefined;

/**
 * O IP de quem clicou, como chega atrás do Cloudflare e do balanceador do
 * Render. Só serve para achar a cidade: o IP nunca é gravado.
 */
export function ipDoVisitante(headers: IncomingHttpHeaders, ipDoExpress: string | undefined): string | null {
  const candidato =
    UM(headers["cf-connecting-ip"]) ??
    UM(headers["true-client-ip"]) ??
    UM(headers["x-forwarded-for"])?.split(",")[0]?.trim() ??
    ipDoExpress;
  if (!candidato) return null;
  const ip = candidato.replace(/^::ffff:/, "");
  return ehPrivado(ip) ? null : ip;
}

/** Rede local, loopback e afins não têm cidade. */
export function ehPrivado(ip: string): boolean {
  return (
    /^(10\.|127\.|192\.168\.|169\.254\.|0\.)/.test(ip) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip) ||
    ip === "::1" ||
    /^f[cd][0-9a-f]{2}:/i.test(ip) ||
    /^fe80:/i.test(ip)
  );
}

/** Quando a borda já diz a cidade (Cloudflare com geolocalização, Vercel), vale ela. */
export function localDosCabecalhos(headers: IncomingHttpHeaders): Local | null {
  const decodifica = (v: string | undefined) => {
    if (!v) return null;
    try {
      return decodeURIComponent(v);
    } catch {
      return v;
    }
  };
  const cidade = decodifica(UM(headers["cf-ipcity"]) ?? UM(headers["x-vercel-ip-city"]));
  const estado = decodifica(UM(headers["cf-region-code"]) ?? UM(headers["x-vercel-ip-country-region"]));
  const pais = UM(headers["cf-ipcountry"]) ?? UM(headers["x-vercel-ip-country"]) ?? null;
  if (!cidade && !pais) return null;
  return { cidade, estado, pais: pais && pais !== "XX" ? pais : null };
}

const SETE_DIAS = 7 * 86_400_000;
const MAXIMO_NO_CACHE = 5_000;

/**
 * Cidade, estado e país de um clique, para a tela de cliques.
 *
 * Roda depois do redirecionamento e nunca o atrasa. O IP vai para o serviço
 * de geolocalização (ipapi.co, sem cadastro) e não é gravado em lugar
 * nenhum: fica só a cidade. O cache em memória, por hash do IP, poupa a cota
 * gratuita do serviço quando a mesma pessoa clica de novo.
 */
@Injectable()
export class LocalizacaoDoClique {
  private readonly logger = new Logger(LocalizacaoDoClique.name);
  private readonly cache = new Map<string, { local: Local | null; ate: number }>();
  private pausadoAte = 0;

  async localiza(headers: IncomingHttpHeaders, ipDoExpress: string | undefined): Promise<Local | null> {
    const daBorda = localDosCabecalhos(headers);
    if (daBorda) return daBorda;

    const ip = ipDoVisitante(headers, ipDoExpress);
    if (!ip || process.env.LOCALIZACAO_DOS_CLIQUES === "desligada") return null;

    const chave = createHash("sha256").update(ip).digest("hex").slice(0, 32);
    const guardado = this.cache.get(chave);
    if (guardado && guardado.ate > Date.now()) return guardado.local;
    // Cota estourada: espera uma hora antes de tentar de novo.
    if (Date.now() < this.pausadoAte) return null;

    const local = await this.consulta(ip);
    if (this.cache.size >= MAXIMO_NO_CACHE) this.cache.delete(this.cache.keys().next().value as string);
    this.cache.set(chave, { local, ate: Date.now() + SETE_DIAS });
    return local;
  }

  private async consulta(ip: string): Promise<Local | null> {
    try {
      const resposta = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, {
        headers: { "User-Agent": "timeless-tracking/1.0" },
        signal: AbortSignal.timeout(2_500),
      });
      if (resposta.status === 429) {
        this.pausadoAte = Date.now() + 3_600_000;
        this.logger.warn(JSON.stringify({ event: "localizacao_cota_estourada" }));
        return null;
      }
      if (!resposta.ok) return null;
      const dados = (await resposta.json()) as {
        error?: boolean;
        city?: string;
        region?: string;
        region_code?: string;
        country_code?: string;
      };
      if (dados.error) return null;
      return {
        cidade: dados.city || null,
        estado: dados.region_code || dados.region || null,
        pais: dados.country_code || null,
      };
    } catch {
      return null;
    }
  }
}
