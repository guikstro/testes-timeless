import { RotuloDaSecao } from "@/components/ui/rotulo-da-secao";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";
import { attributionSourceLabel } from "@/lib/attribution";
import { formatCentsAsBRL } from "@/lib/currency";
import { periodoGlobal } from "@/lib/periodo-global";
import { periodoNaFrase } from "@/lib/periodo-global-calculo";
import { tempoRelativo } from "@/lib/relative-time";
import { formataTelefone } from "@/lib/telefone";
import { SeletorDePeriodo } from "@/components/seletor-de-periodo";
import { DataTable } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/skeleton";
import { Pagination } from "@/components/ui/pagination";
import { nomeDaEtapa } from "@/lib/etapas";
import { vocabularioAtual } from "@/lib/vocabulario-atual";
import type { LeadCartao } from "../funil/lead-card";

export const metadata = { title: "Lista de contatos" };

const POR_PAGINA = 50;

interface Busca {
  pagina?: string;
  search?: string;
  periodo?: string;
  de?: string;
  ate?: string;
  days?: string;
}

/**
 * Vendas → Lista: os mesmos contatos do Kanban, um por linha, para quem quer
 * ler e comparar em vez de arrastar. Segue o período global, como o quadro.
 */
export default async function ListaDeContatosPage({ searchParams }: { searchParams: Promise<Busca> }) {
  const params = await searchParams;
  const todos = params.periodo === "todos";
  const periodo = await periodoGlobal(todos ? { ...params, periodo: undefined } : params);
  const pagina = Math.max(1, Number.parseInt(params.pagina ?? "1", 10) || 1);

  const consulta = new URLSearchParams({ limit: String(POR_PAGINA), offset: String((pagina - 1) * POR_PAGINA) });
  if (params.search) consulta.set("search", params.search);
  if (!todos) {
    consulta.set("de", periodo.de);
    consulta.set("ate", periodo.ate);
  }
  const vocabulario = await vocabularioAtual();
  const { items, total } = await apiFetch<{ items: LeadCartao[]; total: number }>(`/leads?${consulta.toString()}`);

  const hrefDaPagina = (n: number) => {
    const q = new URLSearchParams();
    for (const [chave, valor] of Object.entries(params)) if (valor && chave !== "pagina") q.set(chave, valor);
    if (n > 1) q.set("pagina", String(n));
    const texto = q.toString();
    return texto ? `/vendas/lista?${texto}` : "/vendas/lista";
  };

  return (
    <div className="w-full max-w-7xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <RotuloDaSecao className="mb-2.5">
            {todos ? "Todos os períodos" : `Quem chegou ${periodoNaFrase(periodo)}`}
          </RotuloDaSecao>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Contatos</h1>
        </div>
        <SeletorDePeriodo periodo={periodo} comTodos todosAtivo={todos} />
      </div>

      <div className="surface p-4 sm:p-6">
        <DataTable
          legenda="Contatos do período"
          linhas={items}
          chaveDaLinha={(lead) => lead.id}
          vazio={
            <EmptyState title="Nenhum contato neste período" description="Troque o período para ver outros contatos." />
          }
          colunas={[
            {
              chave: "nome",
              titulo: "Contato",
              principal: true,
              celula: (lead) => (
                <Link
                  href={`/vendas/contato/${lead.id}`}
                  className="focus-ring rounded font-medium text-ink hover:underline"
                >
                  {lead.name ?? formataTelefone(lead.normalizedPhone)}
                </Link>
              ),
            },
            { chave: "etapa", titulo: "Etapa", celula: (lead) => nomeDaEtapa(lead.status, vocabulario) },
            { chave: "origem", titulo: "Origem", celula: (lead) => attributionSourceLabel(lead.attribution) },
            {
              chave: "responsavel",
              titulo: "Responsável",
              celula: (lead) => lead.responsavel?.name ?? "Sem responsável",
            },
            {
              chave: "ultimo",
              titulo: "Último contato",
              celula: (lead) => (
                <span className={lead.awaitingReply ? "text-warning" : undefined}>
                  {tempoRelativo(lead.lastContactAt)}
                  {lead.awaitingReply ? ", esperando resposta" : ""}
                </span>
              ),
            },
            {
              chave: "valor",
              titulo: "Valor",
              alinhar: "direita",
              celula: (lead) =>
                lead.sale?.amountCents != null
                  ? formatCentsAsBRL(lead.sale.amountCents)
                  : lead.valorPotencialCentavos != null
                    ? formatCentsAsBRL(lead.valorPotencialCentavos)
                    : "",
            },
          ]}
        />
        <Pagination pagina={pagina} porPagina={POR_PAGINA} total={total} hrefDaPagina={hrefDaPagina} />
      </div>
    </div>
  );
}
