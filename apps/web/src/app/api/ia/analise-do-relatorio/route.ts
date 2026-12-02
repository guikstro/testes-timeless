import { NextRequest } from "next/server";
import { repassaParaApi } from "@/lib/api-proxy";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const corpo = await request.text();
  return repassaParaApi(request, "/ia/analise-do-relatorio", { method: "POST", body: corpo });
}
