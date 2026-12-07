import type { CampanhaDoInicio } from "@/lib/inicio/leitura-simples";
import type { CampanhaComparada } from "./tipos";

/** As campanhas com atividade no período, no formato dos cartões do Início. */
export function campanhasParaOInicio(campanhas: CampanhaComparada[]): CampanhaDoInicio[] {
  return campanhas
    .filter((c) => c.atual)
    .map((c) => {
      const a = c.atual!;
      const antes = c.anterior;
      const clientesAntes = antes ? (antes.clientes ?? antes.vendas) : 0;
      return {
        externalId: c.externalId,
        nome: c.nome,
        plataforma: c.plataforma,
        gastoCentavos: a.gastoCentavos,
        cliques: a.cliques,
        conversas: Math.max(a.leads, a.conversasNaPlataforma ?? 0),
        qualificados: a.qualificados,
        clientes: a.clientes ?? a.vendas,
        custoPorClienteAntesCentavos:
          antes && clientesAntes > 0 && antes.gastoCentavos > 0 ? Math.round(antes.gastoCentavos / clientesAntes) : null,
      };
    });
}
