import { NextRequest } from "next/server";
import { repassaParaApi } from "@/lib/api-proxy";
import { cabecalhosDoCliente } from "@/lib/ip-do-cliente";

/** Pede o código para conectar pelo número de telefone, com o IP de quem abriu o link (o limite conta por ele). */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const corpo = await request.text();
  return repassaParaApi(request, `/publico/whatsapp/${encodeURIComponent(token)}/codigo`, {
    method: "POST",
    body: corpo,
    headers: cabecalhosDoCliente(request),
  });
}
