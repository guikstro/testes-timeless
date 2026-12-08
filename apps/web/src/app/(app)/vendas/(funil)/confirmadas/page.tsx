import { SeletorDePeriodo } from "@/components/seletor-de-periodo";
import { periodoGlobal } from "@/lib/periodo-global";
import { sessaoAtual } from "@/lib/sessao";
import { SalesWorkspace } from "../sales-workspace";

export const metadata = { title: "Vendas confirmadas" };

/** Vendas → Vendas confirmadas. A permissão de leads é conferida no layout de Vendas. */
export default async function VendasConfirmadasPage({ searchParams }: { searchParams: Promise<{ periodo?: string; de?: string; ate?: string }> }) {
  const session = await sessaoAtual();
  const periodo = await periodoGlobal(await searchParams);
  return (
    <SalesWorkspace
      key={`${periodo.de}-${periodo.ate}`}
      periodo={{ de: periodo.de, ate: periodo.ate, linha: `${periodo.rotulo}, de ${dia(periodo.de)} a ${dia(periodo.ate)}` }}
      seletorDePeriodo={<SeletorDePeriodo periodo={periodo} />}
      filtroInicial="CONFIRMED"
      canManage={session.capacidades.includes("lead.manage")}
      canAnalyze={session.capacidades.includes("analytics.read")}
    />
  );
}

function dia(iso: string): string {
  const [ano, mes, d] = iso.split("-");
  return `${d}/${mes}/${ano}`;
}
