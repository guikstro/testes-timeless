import { NextRequest } from "next/server";
import { repassaParaApi } from "@/lib/api-proxy";

/** Repasse da foto de perfil; rota e não ação pelo mesmo motivo da logo (corpo grande). */
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const corpo = await request.text();
  return repassaParaApi(request, "/conta/foto", { method: "POST", body: corpo });
}

export async function DELETE(request: NextRequest) {
  return repassaParaApi(request, "/conta/foto", { method: "DELETE" });
}
