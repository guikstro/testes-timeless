import { NextRequest, NextResponse } from "next/server";
import { ADMIN_REFRESH_TOKEN_COOKIE, REFRESH_TOKEN_MAX_AGE, SESSION_COOKIE_OPTIONS } from "@/lib/session";
import { chamaComoTimeless, reabreSessaoDaTimeless } from "@/lib/visita/sessao-da-timeless";

/**
 * Os clientes para onde o operador pode trocar sem encerrar a visita.
 *
 * A lista vem da administração, com a sessão da Timeless guardada, e por isso
 * respeita o escopo de cada operador: quem atende três clientes vê três.
 */
export async function GET(request: NextRequest) {
  const sessao = await reabreSessaoDaTimeless(request);
  if (!sessao) return NextResponse.json({ clientes: [], semSessao: true });

  const resposta = await chamaComoTimeless(sessao, "/admin/painel");
  const corpo = resposta?.ok ? ((await resposta.json()) as { id: string; name: string }[]) : [];

  const saida = NextResponse.json({ clientes: corpo.map((c) => ({ id: c.id, nome: c.name })) });
  // O refresh guardado foi rotacionado: sem gravar o novo, a próxima troca falha.
  saida.cookies.set(ADMIN_REFRESH_TOKEN_COOKIE, sessao.refreshToken, {
    ...SESSION_COOKIE_OPTIONS,
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
  return saida;
}
