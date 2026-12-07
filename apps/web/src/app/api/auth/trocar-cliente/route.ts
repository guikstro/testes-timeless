import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  ACCESS_TOKEN_MAX_AGE,
  ADMIN_REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_MAX_AGE,
  SESSION_COOKIE_OPTIONS,
} from "@/lib/session";
import { chamaComoTimeless, reabreSessaoDaTimeless } from "@/lib/visita/sessao-da-timeless";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Troca a visita de um cliente para outro, num clique.
 *
 * Por baixo é "Encerrar visita" seguido de "Entrar": a entrada no novo cliente
 * é feita com a sessão da Timeless, passa pela checagem de escopo e de segundo
 * fator da administração e fica na Auditoria. Só depois de ela dar certo a
 * sessão do cliente anterior é revogada; se falhar, o operador continua onde
 * estava.
 */
export async function POST(request: NextRequest) {
  const { organizationId } = (await request.json().catch(() => ({}))) as { organizationId?: string };
  if (!organizationId || !UUID.test(organizationId)) {
    return NextResponse.json({ erro: "Cliente inválido." }, { status: 400 });
  }

  const sessao = await reabreSessaoDaTimeless(request);
  if (!sessao) {
    return NextResponse.json(
      { erro: "A sessão da Timeless venceu. Encerre a visita e entre de novo." },
      { status: 401 },
    );
  }

  const entrada = await chamaComoTimeless(sessao, `/admin/organizations/${organizationId}/impersonate`, {
    method: "POST",
  });
  if (!entrada?.ok) {
    const erro = entrada ? ((await entrada.json().catch(() => null)) as { message?: string } | null)?.message : null;
    const falha = NextResponse.json(
      { erro: erro ?? "Não foi possível entrar neste cliente agora." },
      { status: entrada?.status ?? 502 },
    );
    falha.cookies.set(ADMIN_REFRESH_TOKEN_COOKIE, sessao.refreshToken, {
      ...SESSION_COOKIE_OPTIONS,
      maxAge: REFRESH_TOKEN_MAX_AGE,
    });
    return falha;
  }
  const { accessToken, refreshToken } = (await entrada.json()) as { accessToken: string; refreshToken: string };

  // A visita anterior acaba aqui: a sessão dela é revogada na API.
  const refreshAnterior = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  if (refreshAnterior) {
    const accessAnterior = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
    await fetch(`${API_URL}/auth/logout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(accessAnterior ? { Authorization: `Bearer ${accessAnterior}` } : {}),
      },
      body: JSON.stringify({ refreshToken: refreshAnterior }),
      cache: "no-store",
    }).catch(() => undefined);
  }

  const pronto = NextResponse.json({ destino: "/dashboard" });
  pronto.cookies.set(ADMIN_REFRESH_TOKEN_COOKIE, sessao.refreshToken, {
    ...SESSION_COOKIE_OPTIONS,
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
  pronto.cookies.set(ACCESS_TOKEN_COOKIE, accessToken, { ...SESSION_COOKIE_OPTIONS, maxAge: ACCESS_TOKEN_MAX_AGE });
  pronto.cookies.set(REFRESH_TOKEN_COOKIE, refreshToken, { ...SESSION_COOKIE_OPTIONS, maxAge: REFRESH_TOKEN_MAX_AGE });
  return pronto;
}
