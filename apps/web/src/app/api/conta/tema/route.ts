import { NextRequest } from "next/server";
import { repassaParaApi } from "@/lib/api-proxy";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest) {
  const corpo = await request.text();
  return repassaParaApi(request, "/conta/tema", { method: "PATCH", body: corpo });
}
