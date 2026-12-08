import { apiFetch } from "@/lib/api-client";
import { formataDia } from "@/lib/periodo";
import { periodoGlobal } from "@/lib/periodo-global";
import { SeletorDePeriodo } from "@/components/seletor-de-periodo";
import { formatCentsAsBRL } from "@/lib/currency";
import { PainelDaVerba } from "./painel-da-verba";
import { ExtratoDiario } from "./extrato-diario";
import { TabelaDeAnuncios } from "./tabela-de-anuncios";
import { Identificacao } from "./identificacao";
import { HistoricoDeVerbas } from "./historico-de-verbas";
import { Procedencia } from "./procedencia";
import { SaldoDasContas } from "./saldo-das-contas";
import { ParaOndeFoi } from "./para-onde-foi";
import { SimuladorDeVerba } from "./simulador";
import type { BaseDoSimulador } from "@/lib/simulador-de-verba";
import { Anuncios, Recargas, SaudeDaConta, SituacaoDaVerba, Verba } from "./tipos";
import { buscaCampanhas, comparacaoDoDetalhe, montaLinhas } from "../dados-por-resultado";
import { conexaoDoWhatsApp } from "@/lib/conexao-do-whatsapp";
import { medicaoDeLeads } from "@/lib/medicao-de-leads";
import { sessaoAtual } from "@/lib/sessao";
import { vocabularioAtual } from "@/lib/vocabulario-atual";
import type { Vocabulario } from "@/lib/vocabulario";
import type { LinhaDeCampanha } from "../linhas-por-resultado";
import { pode } from "@/lib/permissoes";

export const metadata = { title: "Verba do mês" };

interface Busca {
  periodo?: string;
  days?: string;
  de?: string;
  ate?: string;
}

/**
 * A verba: quanto foi combinado, quanto já saiu, em que dia saiu e por qual
 * anúncio.
 *
 * A ordem das seções é a ordem das perguntas, não a ordem em que elas foram
 * construídas:
 *
 *   1. Quanto sobra e até quando dá.      (o painel)
 *   2. Como o dinheiro saiu ao longo do mês. (o extrato)
 *   3. Para onde ele foi.                  (a tabela por anúncio)
 *   4. De quanto disso dá para ter certeza. (a identificação)
 *   5. O que foi combinado, e quando.       (o histórico)
 *   6. De onde vêm estes números.           (a procedência)
 *
 * A identificação vem logo depois da tabela de propósito: ela é a ressalva da
 * tabela, e ressalva que aparece no fim da página chega tarde demais.
 */
export default async function VerbaPage({ searchParams }: { searchParams: Promise<Busca> }) {
  const params = await searchParams;

  // O período global, o mesmo das outras abas.
  const global = await periodoGlobal(params);
  const periodo = { de: global.de, ate: global.ate };

  const { organization, metaEmUso } = await sessaoAtual();
  const [situacao, verbas, dados, sessao, saude, recargas, busca, conexao, vocabulario] = await Promise.all([
    apiFetch<SituacaoDaVerba | null>("/verbas/resumo"),
    apiFetch<Verba[]>("/verbas"),
    apiFetch<Anuncios>(`/analytics/anuncios?de=${periodo.de}&ate=${periodo.ate}`),
    apiFetch<{ capacidades: string[] }>("/auth/session"),
    // Sem a Meta em uso não há saldo para ler, nem alerta para dar.
    metaEmUso ? apiFetch<SaudeDaConta | null>("/integrations/meta/saude") : Promise.resolve(null),
    // Opcionais: sem eles a tela continua, só sem o saldo do Google e sem a lista por campanha.
    apiFetch<Recargas>("/verbas/recargas").catch(() => null),
    buscaCampanhas({ periodo, comparacao: comparacaoDoDetalhe(periodo, null), foco: organization.foco }).catch(
      () => null,
    ),
    conexaoDoWhatsApp(),
    vocabularioAtual(),
  ]);
  const medido =
    busca !== null &&
    medicaoDeLeads({ conexao, ate: periodo.ate, leads: busca.dados.totais.leads + busca.dados.semCampanha.atual }) ===
      "medido";
  const linhas = busca ? montaLinhas(busca, { medido, foco: organization.foco, vocabulario }) : [];

  /*
    Quem atende lê tudo e não escreve nada. Esconder o botão é cortesia: a
    trava de verdade está no servidor, que confere papel, escopo e verba antes
    de tocar na conta.
  */
  const podeControlar = pode(sessao, "ad.manage");

  const hoje = hojeEmBrasilia();
  // O ritmo de gasto só faz sentido no período que inclui hoje.
  const diasDecorridos =
    hoje >= periodo.de && hoje <= periodo.ate
      ? Math.round((Date.parse(hoje) - Date.parse(periodo.de)) / 86_400_000) + 1
      : null;

  return (
    <div className="w-full max-w-7xl space-y-6">
      <header>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-apoio font-medium text-ink-mute">
              {global.rotulo}, de {formataDia(periodo.de)} a {formataDia(periodo.ate)}
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink">Verba do mês</h1>
            {/*
              O subtítulo conclui em vez de descrever: com números na mão, ele
              diz o que aconteceu no período, não o nome da tela.
            */}
            <p className="mt-0.5 text-corpo text-ink-mute">{resumoEmUmaLinha(dados, linhas, vocabulario)}</p>
          </div>

          <SeletorDePeriodo periodo={global} />
        </div>
      </header>

      {/*
        Acima do painel de propósito: com a conta parada, nenhum número abaixo
        quer dizer o que parece querer.
      */}
      <SaldoDasContas
        saude={saude}
        metaEmUso={Boolean(metaEmUso)}
        recargas={recargas}
        linhas={linhas}
        vocabulario={vocabulario}
        diasDecorridos={diasDecorridos}
        podeRegistrar={pode(sessao, "budget.manage")}
      />

      <PainelDaVerba situacao={situacao} gastoDeHoje={gastoDeHoje(dados, hoje)} />

      <ParaOndeFoi linhas={linhas} />

      <SimuladorDeVerba base={baseDoSimulador(dados, linhas)} rotuloDoPeriodo={global.rotulo.toLowerCase()} />

      <ExtratoDiario dias={dados.porDia} />

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-display text-xl font-semibold tracking-tight text-ink">Anúncio por anúncio</h2>
          {dados.totais.semRetorno > 0 ? (
            <p className="text-corpo text-ink-mute">
              <span className="font-medium text-ink">{dados.totais.semRetorno}</span>{" "}
              {dados.totais.semRetorno === 1
                ? "anúncio investiu sem gerar conversa"
                : "anúncios investiram sem gerar conversa"}
            </p>
          ) : null}
        </div>

        <TabelaDeAnuncios anuncios={dados.anuncios} podeControlar={podeControlar} />
      </section>

      <Identificacao dados={dados.identificacao} />

      <HistoricoDeVerbas verbas={verbas} hoje={hoje} />

      <Procedencia dados={dados} periodo={periodo} />
    </div>
  );
}

/**
 * A conclusão do período em uma linha.
 *
 * Um título que descreve ("Verba") obriga a ler a tela inteira para saber o
 * que houve. Com um número e uma comparação, a primeira linha já conclui.
 */
function resumoEmUmaLinha(dados: Anuncios, linhas: LinhaDeCampanha[], vocabulario: Vocabulario): string {
  // O detalhe por anúncio cobre só os últimos dias sincronizados; o total por
  // campanha cobre o período todo. Vale o que enxerga mais.
  const porCampanha = linhas.reduce((s, l) => s + l.gastoCentavos, 0);
  if (porCampanha > dados.totais.gastoCentavos) {
    const conversas = linhas.reduce((s, l) => s + l.numeros.leads, 0);
    const fechados = linhas.reduce((s, l) => s + l.numeros.vendas, 0);
    const resultado =
      fechados > 0 ? ` e ${fechados} ${fechados === 1 ? vocabulario.fechado : vocabulario.fechados.toLowerCase()}` : "";
    return `${formatCentsAsBRL(porCampanha)} investidos, ${conversas} ${conversas === 1 ? "conversa" : "conversas"}${resultado}.`;
  }
  const { gastoCentavos, leads, vendas } = dados.totais;

  if (gastoCentavos === 0) {
    return "Nenhum investimento registrado neste período.";
  }
  if (leads === 0) {
    return `${formatCentsAsBRL(gastoCentavos)} investidos e nenhuma conversa atribuída ainda.`;
  }

  const porLead = formatCentsAsBRL(Math.round(gastoCentavos / leads));
  const venda = vendas > 0 ? `, ${vendas} ${vendas === 1 ? "virou cliente" : "viraram clientes"}` : "";
  return `${formatCentsAsBRL(gastoCentavos)} investidos, ${leads} ${leads === 1 ? "conversa" : "conversas"} a ${porLead} cada${venda}.`;
}

/**
 * A base do simulador: o mesmo critério do resumo, vale a fonte que enxerga mais.
 */
function baseDoSimulador(dados: Anuncios, linhas: LinhaDeCampanha[]): BaseDoSimulador {
  const porCampanha = linhas.reduce((s, l) => s + l.gastoCentavos, 0);
  const { gastoCentavos, leads, vendas, receitaCentavos } = dados.totais;
  if (porCampanha > gastoCentavos) {
    return {
      gastoCentavos: porCampanha,
      conversas: linhas.reduce((s, l) => s + l.numeros.leads, 0),
      vendas: linhas.reduce((s, l) => s + l.numeros.vendas, 0),
      receitaCentavos,
    };
  }
  return { gastoCentavos, conversas: leads, vendas, receitaCentavos };
}

/**
 * Quanto saiu hoje.
 *
 * Null em dois casos que a tela precisa tratar igual, porque nos dois o número
 * não existe: hoje está fora do período que se está olhando (um mês passado),
 * e a sincronia ainda não cobriu o dia.
 */
function gastoDeHoje(dados: Anuncios, hoje: string): number | null {
  return dados.porDia.find((dia) => dia.dia === hoje)?.gastoCentavos ?? null;
}

/** O dia do cliente, que é o de Brasília, e não o do servidor. */
function hojeEmBrasilia(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}
