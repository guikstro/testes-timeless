import { NextRequest, NextResponse } from "next/server";
import { cabecalhosDoCliente } from "@/lib/ip-do-cliente";
import {
  ACCESS_TOKEN_COOKIE,
  ACCESS_TOKEN_MAX_AGE,
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_MAX_AGE,
  MFA_CHALLENGE_COOKIE,
  MFA_CHALLENGE_MAX_AGE,
  MFA_CONFIAVEL_COOKIE,
  SESSION_COOKIE_OPTIONS,
} from "@/lib/session";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

export async function POST(request: NextRequest) {
  const payload = await request.json();
  // O aparelho lembrado vem do cookie httpOnly, nunca do que a página mandou.
  const dispositivoConfiavel = request.cookies.get(MFA_CONFIAVEL_COOKIE)?.value;
  if (dispositivoConfiavel) payload.dispositivoConfiavel = dispositivoConfiavel;
  else delete payload.dispositivoConfiavel;

  const backendResponse = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    // O IP de quem está tentando entrar, e não o do contêiner do site: sem
    // ele o limite de tentativas contaria todos os clientes num balde só.
    headers: { "Content-Type": "application/json", ...cabecalhosDoCliente(request) },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  const body = await backendResponse.json();

  if (!backendResponse.ok) {
    return NextResponse.json(body, { status: backendResponse.status });
  }

  /*
    Conta com segundo fator: a senha bateu e nenhuma sessão foi emitida.

    O desafio vai para um cookie httpOnly, e não para o corpo da resposta:
    trocado por um código, ele vira sessão completa, e entregá-lo ao
    JavaScript da página o exporia a qualquer script que rodasse ali. A página
    só precisa saber que falta o código.

    Sem este ramo, o handler gravava `undefined` nos cookies de sessão e
    respondia `ok`, o que fazia a tela seguir para o painel e ser devolvida ao
    login — com o efeito colateral de pular o segundo fator inteiro.
  */
  if (body?.mfaObrigatorio) {
    const desafio = NextResponse.json({ mfaObrigatorio: true });
    desafio.cookies.set(MFA_CHALLENGE_COOKIE, body.desafio, {
      ...SESSION_COOKIE_OPTIONS,
      maxAge: MFA_CHALLENGE_MAX_AGE,
    });
    return desafio;
  }

  // Busca o nome com o token recém-emitido para a tela de entrada poder
  // cumprimentar quem volta. É aqui, e não num endpoint público que receba um
  // e-mail: responder "quem é o dono deste e-mail?" antes da senha revelaria
  // quais e-mails têm conta, que é exatamente o que o login evita hoje ao
  // comparar contra um hash falso e devolver sempre a mesma mensagem.
  let firstName: string | null = null;
  try {
    const session = await fetch(`${API_URL}/auth/session`, {
      headers: { Authorization: `Bearer ${body.accessToken}` },
      cache: "no-store",
    });
    if (session.ok) {
      const data = await session.json();
      firstName = String(data?.user?.name ?? "").trim().split(/\s+/)[0] || null;
    }
  } catch {
    // Saudação é enfeite: se falhar, o login continua valendo.
  }

  const response = NextResponse.json({ ok: true, firstName });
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
