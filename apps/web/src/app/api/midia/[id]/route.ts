import { NextRequest, NextResponse } from "next/server";
import { ACCESS_TOKEN_COOKIE } from "@/lib/session";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api";

export const dynamic = "force-dynamic";

/**
 * O áudio de uma mensagem, repassado da API com o cookie de sessão.
 *
 * À parte de `repassaParaApi` porque o corpo é binário e o pedido de trecho
 * (`Range`) precisa ir e voltar: é ele que deixa pular dentro do áudio.
 */
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[a-f0-9-]{36}$/.test(id)) return NextResponse.json({ message: "Áudio não encontrado." }, { status: 404 });

  const token = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const range = request.headers.get("range");
  const resposta = await fetch(`${API_URL}/conversations/midia/${id}`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(range ? { Range: range } : {}),
    },
    cache: "no-store",
  });

  const cabecalhos = new Headers();
  for (const nome of ["content-type", "content-length", "content-range", "accept-ranges"]) {
    const valor = resposta.headers.get(nome);
    if (valor) cabecalhos.set(nome, valor);
  }
  cabecalhos.set("Cache-Control", "private, max-age=86400");
  return new NextResponse(resposta.body, { status: resposta.status, headers: cabecalhos });
}
