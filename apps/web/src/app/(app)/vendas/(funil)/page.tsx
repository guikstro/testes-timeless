import { RotuloDaSecao } from "@/components/ui/rotulo-da-secao";
import { apiFetch } from "@/lib/api-client";
import { AvisoDeMedicao } from "@/components/aviso-de-medicao";
import { conexaoDoWhatsApp } from "@/lib/conexao-do-whatsapp";
import { hojeEmBrasilia, inicioDaMedicao, medicaoDeLeads } from "@/lib/medicao-de-leads";
import { EmptyState } from "@/components/ui/skeleton";
import { ESTAGIOS } from "./funil/estagios";
import { vocabularioAtual } from "@/lib/vocabulario-atual";
import { LeadBoard } from "./funil/lead-board";
import { LeadCartao } from "./funil/lead-card";
import { LeadsFilters } from "./funil/leads-filters";
import { FILTRO_DE_RESPONSAVEL, type Responsavel } from "@/lib/leads/acompanhamento";
import { periodoGlobal } from "@/lib/periodo-global";
import { periodoNaFrase } from "@/lib/periodo-global-calculo";
import { SeletorDePeriodo } from "@/components/seletor-de-periodo";
import { Info } from "@/components/ui/info";
import { motivoParaNaoResponder } from "@/lib/conversas/motivo-para-nao-responder";

export const metadata = { title: "Vendas" };

interface PaginatedResult<T> {
  items: T[];
  total: number;
}

/**
 * Teto por coluna, não pelo quadro inteiro.
 *
 * Antes o quadro pedia uma página só e a dividia em quatro, então uma coluna
 * cheia roubava espaço das outras: cem leads novos escondiam todas as vendas.
 * Cada coluna agora tem o seu orçamento, e o total de cada uma vem do próprio
 * servidor em vez de ser contado no que coube.
 */
const POR_COLUNA = 60;

const DESCRICAO_DA_REGRA = {
  TRAFEGO_PAGO: "Só quem chegou pelos seus anúncios, com a campanha de origem.",
  RASTREADO: "Quem chegou pelos anúncios ou pelos links rastreáveis, com a origem de cada um.",
  TODOS: "Todas as conversas que chegaram pelo WhatsApp, com a origem quando ela existe.",
} as const;

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    aguardando?: string;
    responsavel?: string;
    periodo?: string;
    de?: string;
    ate?: string;
    days?: string;
  }>;
}) {
  const params = await searchParams;
  const soAguardando = params.aguardando === "1";
  // O quadro segue o período global (quem chegou nele). "Todos" mostra o
  // quadro inteiro, de todos os tempos.
  const todos = params.periodo === "todos";
  const periodo = await periodoGlobal(todos ? { ...params, periodo: undefined } : params);
  // Um valor estranho na URL é ignorado, e não um 400 na tela.
  const responsavel = params.responsavel && FILTRO_DE_RESPONSAVEL.test(params.responsavel) ? params.responsavel : null;

  // Uma consulta por coluna, em paralelo. São independentes, então esperar
  // uma pela outra só somaria latência.
  const [colunas, conexao, pessoas] = await Promise.all([
    Promise.all(
      ESTAGIOS.map(async (estagio) => {
        const consulta = new URLSearchParams({ limit: String(POR_COLUNA), offset: "0", status: estagio });
        if (params.search) consulta.set("search", params.search);
        if (!todos) {
          consulta.set("de", periodo.de);
          consulta.set("ate", periodo.ate);
        }
        if (responsavel) consulta.set("responsavel", responsavel);

        const { items, total } = await apiFetch<PaginatedResult<LeadCartao>>(`/leads?${consulta.toString()}`);
        return { estagio, itens: soAguardando ? items.filter((lead) => lead.awaitingReply) : items, total };
      }),
    ),
    conexaoDoWhatsApp(),
    // Sem a lista, o filtro mostra só "meus" e "sem responsável".
    apiFetch<Responsavel[]>("/leads/responsaveis").catch(() => [] as Responsavel[]),
  ]);

  // A regra muda o que "lead" quer dizer nesta tela, então ela é dita aqui.
  // Uma falha na leitura só tira a frase, e não a tela.
  const [regra, pendentesDaIa] = await Promise.all([
    apiFetch<{ origemDosLeads: "TRAFEGO_PAGO" | "RASTREADO" | "TODOS" }>("/integrations/whatsapp/regra").catch(
      () => null,
    ),
    apiFetch<{ pendentes: number }>("/ia/leitura-das-conversas")
      .then((r) => r.pendentes)
      .catch(() => null),
  ]);

  const totalGeral = colunas.reduce((soma, coluna) => soma + coluna.total, 0);
  const mostrados = colunas.reduce((soma, coluna) => soma + coluna.itens.length, 0);
  const filtrando = Boolean(params.search || soAguardando || responsavel || !todos);
  // Com filtro, zero é resposta ao filtro e não diz nada sobre a conexão.
  const medicao = filtrando ? "medido" : medicaoDeLeads({ conexao, ate: hojeEmBrasilia(), leads: totalGeral });

  return (
    <div className="w-full max-w-7xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <RotuloDaSecao className="mb-2.5">
            {todos ? "Todos os períodos" : `Quem chegou ${periodoNaFrase(periodo)}`}
          </RotuloDaSecao>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">
            Caminho até virar cliente
            <Info
              texto={
                regra
                  ? DESCRICAO_DA_REGRA[regra.origemDosLeads]
                  : "Cada pessoa que chamou no WhatsApp, da primeira mensagem ao fechamento, com a origem comprovada."
              }
            />
          </h1>
        </div>
        <SeletorDePeriodo periodo={periodo} comTodos todosAtivo={todos} />
      </div>

      <AvisoDeMedicao medicao={medicao} desde={conexao ? inicioDaMedicao(conexao) : null} />

      <LeadsFilters total={totalGeral} pessoas={pessoas} />

      {mostrados === 0 ? (
        <div className="surface">
          <EmptyState
            title={filtrando ? "Nenhum contato com esses filtros" : "Nenhum contato ainda"}
            description={
              filtrando
                ? "Tente outro termo, ou limpe os filtros para ver o quadro inteiro."
                : medicao === "medido"
                  ? "Assim que a primeira mensagem chegar no WhatsApp conectado, ela aparece aqui como contato."
                  : "Os contatos aparecem aqui quando as mensagens começarem a chegar no WhatsApp conectado."
            }
          />
        </div>
      ) : (
        <>
          <LeadBoard
            colunas={colunas}
            vocabulario={await vocabularioAtual()}
            motivoParaNaoResponder={motivoParaNaoResponder(conexao)}
            pendentesDaIa={pendentesDaIa ?? 0}
            iaDisponivel={pendentesDaIa !== null}
          />

          {colunas.some((coluna) => coluna.total > coluna.itens.length) ? (
            <p className="mt-4 text-center text-apoio text-ink-mute">
              Cada coluna mostra até {POR_COLUNA} contatos, do contato mais recente. Use a busca para chegar nos outros.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
