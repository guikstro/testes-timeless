import { sessaoAtual } from "@/lib/sessao";
import { SalesWorkspace } from "../sales-workspace";

export const metadata = { title: "Vendas a confirmar" };

/**
 * Vendas → A confirmar: as vendas que o sistema achou na conversa e que
 * alguém precisa confirmar. Mesma tela das confirmadas, aberta no filtro.
 */
export default async function VendasAConfirmarPage() {
  const session = await sessaoAtual();
  return (
    <SalesWorkspace
      filtroInicial="POSSIBLE"
      canManage={session.capacidades.includes("lead.manage")}
      canAnalyze={session.capacidades.includes("analytics.read")}
    />
  );
}
