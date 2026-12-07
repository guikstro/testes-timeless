import { NextRequest } from "next/server";
import { cabecalhosDoCliente } from "@/lib/ip-do-cliente";
import { ADMIN_REFRESH_TOKEN_COOKIE } from "@/lib/session";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

export interface SessaoDaTimeless {
  accessToken: string;
  /** Já rotacionado: quem chamou precisa gravar este no cookie, o antigo morreu. */
  refreshToken: string;
}

/**
 * Reabre a sessão da Timeless guardada ao entrar no cliente (`entrar-como`).
 *
 * É ela, e não a sessão da visita, que fala com a administração. Assim a regra
 * da API continua de pé: de dentro de um cliente não se alcança a
 * administração, e trocar de cliente é sair e entrar de novo, com o registro
 * de entrada na Auditoria e o prazo de 30 minutos da nova visita.
 *
 * Devolve null sem sessão guardada ou com ela vencida.
 */
export async function reabreSessaoDaTimeless(request: NextRequest): Promise<SessaoDaTimeless | null> {
  const guardada = request.cookies.get(ADMIN_REFRESH_TOKEN_COOKIE)?.value;
  if (!guardada) return null;
  try {
    const resposta = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...cabecalhosDoCliente(request) },
      body: JSON.stringify({ refreshToken: guardada }),
      cache: "no-store",
    });
    if (!resposta.ok) return null;
    const corpo = (await resposta.json()) as Partial<SessaoDaTimeless>;
    if (!corpo.accessToken || !corpo.refreshToken) return null;
    return { accessToken: corpo.accessToken, refreshToken: corpo.refreshToken };
  } catch {
    return null;
  }
}

export async function chamaComoTimeless(
  sessao: SessaoDaTimeless,
  caminho: string,
  init: { method?: "GET" | "POST" } = {},
): Promise<Response | null> {
  try {
    return await fetch(`${API_URL}${caminho}`, {
      method: init.method ?? "GET",
      headers: { Authorization: `Bearer ${sessao.accessToken}` },
      cache: "no-store",
    });
  } catch {
    return null;
  }
}
