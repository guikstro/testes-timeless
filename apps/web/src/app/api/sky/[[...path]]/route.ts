import { NextRequest, NextResponse } from "next/server";
import { repassaParaApi } from "@/lib/api-proxy";

/**
 * Ponte do navegador para a Sky (Fase 7B): `GET /sky`, `PATCH /sky`,
 * `GET /sky/conquistas` e `POST /sky/avisos-vistos`. Só esses caminhos; o
 * resto devolve 404 sem chegar à API.
 */
type Context = { params: Promise<{ path?: string[] }> };

async function caminho(context: Context): Promise<string> {
  const { path } = await context.params;
  return (path ?? []).join("/");
}
const naoEncontrada = () =>
  NextResponse.json({ message: "Rota não encontrada." }, { status: 404 });

export async function GET(request: NextRequest, context: Context) {
  const c = await caminho(context);
  if (c === "") return repassaParaApi(request, "/sky");
  if (c === "conquistas") return repassaParaApi(request, "/sky/conquistas");
  return naoEncontrada();
}

export async function PATCH(request: NextRequest, context: Context) {
  if ((await caminho(context)) !== "") return naoEncontrada();
  return repassaParaApi(request, "/sky", {
    method: "PATCH",
    body: await request.text(),
  });
}

export async function POST(request: NextRequest, context: Context) {
  if ((await caminho(context)) !== "avisos-vistos") return naoEncontrada();
  return repassaParaApi(request, "/sky/avisos-vistos", { method: "POST" });
}
