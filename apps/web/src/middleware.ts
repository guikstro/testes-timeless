import { NextRequest, NextResponse } from "next/server";
import { cabecalhosDoCliente } from "@/lib/ip-do-cliente";
import { redireciona } from "@/lib/redireciona";
import {
  ACCESS_TOKEN_COOKIE,
  ACCESS_TOKEN_MAX_AGE,
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_MAX_AGE,
  SESSION_COOKIE_OPTIONS,
} from "@/lib/session";

// "/webhooks" saiu: a tela nunca existiu e o link quebrado no menu foi
// removido na Fase 9. "/admin" saiu quando a administração virou site
// próprio, com sessão, cookies e middleware dela — este aqui não a alcança
// mais, e manter o caminho na lista daria a impressão de que alcança.
const PROTECTED_PREFIXES = ["/dashboard", "/conversas", "/leads", "/links", "/integrations", "/settings", "/campanhas", "/verba", "/vendas", "/relatorio", "/notifications", "/clientes", "/inicio", "/equipe", "/relatorio-geral", "/design", "/saude", "/anuncios", "/conteudo", "/ajustes"];
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

/**
 * Segundos até o token de acesso vencer, lidos do próprio JWT (sem conferir a
 * assinatura: isto só decide se vale renovar antes; quem confere é a API).
 * Sem token, ou ilegível, conta como vencido.
 */
function segundosAteVencer(token: string | undefined): number {
  if (!token) return 0;
  try {
    const corpo = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(corpo)) as { exp?: number };
    return exp ? exp - Math.floor(Date.now() / 1000) : 0;
  } catch {
    return 0;
  }
}

/** Renova um pouco antes de vencer: um token que vence no meio da página derrubava a sessão. */
const RENOVA_SE_FALTAR_SEGUNDOS = 5 * 60;

// Chamadas que a própria tela faz depois de aberta (/api/...). Login, sessão e
// páginas públicas ficam de fora: não têm sessão para renovar.
const API_SEM_SESSAO = ["/api/auth/", "/api/publico/", "/api/convites/", "/api/versao", "/api/telemetria"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const ehApi = pathname.startsWith("/api/");
  if (ehApi && API_SEM_SESSAO.some((prefixo) => pathname.startsWith(prefixo))) {
    return NextResponse.next();
  }
  const isProtected = ehApi || PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (!isProtected) {
    return NextResponse.next();
  }

  if (segundosAteVencer(request.cookies.get(ACCESS_TOKEN_COOKIE)?.value) > RENOVA_SE_FALTAR_SEGUNDOS) {
    return NextResponse.next();
  }

  // The access token (15 min TTL) is gone but the refresh token (7 days) may
  // still be valid — silently rotate it instead of forcing a re-login every
  // 15 minutes, which was happening because nothing ever called this before.
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  if (refreshToken) {
    try {
      const backendResponse = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...cabecalhosDoCliente(request) },
        body: JSON.stringify({ refreshToken }),
      });

      if (backendResponse.ok) {
        const body = await backendResponse.json();

        // Make the new access token visible to this same request's downstream
        // Server Components (a Set-Cookie header alone only takes effect on
        // the browser's *next* request).
        request.cookies.set(ACCESS_TOKEN_COOKIE, body.accessToken);

        const response = NextResponse.next({ request });
        response.cookies.set(ACCESS_TOKEN_COOKIE, body.accessToken, {
          ...SESSION_COOKIE_OPTIONS,
          maxAge: ACCESS_TOKEN_MAX_AGE,
        });
        response.cookies.set(REFRESH_TOKEN_COOKIE, body.refreshToken, {
          ...SESSION_COOKIE_OPTIONS,
          maxAge: REFRESH_TOKEN_MAX_AGE,
        });
        return response;
      }
    } catch {
      // Backend unreachable or refresh token invalid — fall through to login.
    }
  }

  // A chamada de dados segue com o que tiver: quem decide é a API (401), e a
  // tela já sabe levar ao login. Redirecionar aqui entregaria HTML a um fetch.
  if (ehApi) return NextResponse.next();
  // Ainda tinha token válido (só estava perto de vencer): segue com ele.
  if (segundosAteVencer(request.cookies.get(ACCESS_TOKEN_COOKIE)?.value) > 0) return NextResponse.next();
  return redireciona(request, `/login?next=${encodeURIComponent(pathname)}`);
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/conversas/:path*",
    "/leads/:path*",
    "/links/:path*",
    "/integrations/:path*",
    "/settings/:path*",
    // Sem entrar aqui, o middleware nem roda na rota: a lista de prefixos
    // acima não basta sozinha, e a renovação silenciosa de sessão deixava de
    // valer justamente nas telas mais recentes.
    "/campanhas/:path*",
    "/verba/:path*",
    "/vendas/:path*",
    "/relatorio/:path*",
    "/notifications/:path*",
    "/clientes/:path*",
    "/inicio/:path*",
    "/equipe/:path*",
    "/relatorio-geral/:path*",
    "/design/:path*",
    "/saude/:path*",
    // As 5 áreas da Fase 2. Os endereços antigos acima redirecionam (next.config.ts).
    "/anuncios/:path*",
    "/conteudo/:path*",
    "/ajustes/:path*",
    // As chamadas que a tela faz depois de aberta também renovam a sessão.
    "/api/:path*",
  ],
};
