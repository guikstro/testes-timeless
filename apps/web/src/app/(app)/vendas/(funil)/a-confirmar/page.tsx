import { SeletorDePeriodo } from "@/components/seletor-de-periodo";
import { periodoGlobal } from "@/lib/periodo-global";
import { sessaoAtual } from "@/lib/sessao";
import { SalesWorkspace } from "../sales-workspace";

export const metadata = { title: "Vendas a confirmar" };

/**
 * Vendas → A confirmar: as vendas que o sistema achou na conversa e que
 * alguém precisa confirmar. Mesma tela das confirmadas, aberta no filtro.
 */
export default async function VendasAConfirmarPage({ searchParams }: { searchParams: Promise<{ periodo?: string; de?: string; ate?: string }> }) {
  const session = await sessaoAtual();
  const periodo = await periodoGlobal(await searchParams);
  return (
    <SalesWorkspace
      key={`${periodo.de}-${periodo.ate}`}
      periodo={{ de: periodo.de, ate: periodo.ate, linha: `${periodo.rotulo}, de ${dia(periodo.de)} a ${dia(periodo.ate)}` }}
      seletorDePeriodo={<SeletorDePeriodo periodo={periodo} />}
      filtroInicial="POSSIBLE"
      canManage={session.capacidades.includes("lead.manage")}
      canAnalyze={session.capacidades.includes("analytics.read")}
    />
  );
}

function dia(iso: string): string {
  const [ano, mes, d] = iso.split("-");
  return `${d}/${mes}/${ano}`;
}
