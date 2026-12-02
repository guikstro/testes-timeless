import { sessaoAtual } from "@/lib/sessao";
import { SalesWorkspace } from "../sales-workspace";

export const metadata = { title: "Vendas confirmadas" };

/** Vendas → Vendas confirmadas. A permissão de leads é conferida no layout de Vendas. */
export default async function VendasConfirmadasPage() {
  const session = await sessaoAtual();
  return (
    <SalesWorkspace
      filtroInicial="CONFIRMED"
      canManage={session.capacidades.includes("lead.manage")}
      canAnalyze={session.capacidades.includes("analytics.read")}
    />
  );
}
