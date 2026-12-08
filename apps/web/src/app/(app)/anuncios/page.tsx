import { apiFetch } from "@/lib/api-client";
import { conexaoDoWhatsApp } from "@/lib/conexao-do-whatsapp";
import { inicioDaMedicao, medicaoDeLeads } from "@/lib/medicao-de-leads";
import { leIntervalo } from "@/lib/periodo";
import { periodoGlobal } from "@/lib/periodo-global";
import { sessaoAtual } from "@/lib/sessao";
import { Frescor } from "@/components/ui/frescor";
import { leMetricas, metricasDoConjunto, sugereConjunto } from "@/lib/campanhas/metricas";
import { leObjetivo } from "@/lib/campanhas/resultado";
import { OBJETIVOS_DO_NEGOCIO, PerfilDoNegocio } from "@/lib/perfil-do-negocio";
import { vocabularioAtual } from "@/lib/vocabulario-atual";
import { CampanhasView } from "./campanhas-view";
import { buscaCampanhas, comparacaoDoDetalhe, montaLinhas } from "./dados-por-resultado";
import { redirect } from "next/navigation";
import { ExigeArea } from "@/components/exige-area";
import { podeVer } from "@/lib/areas";
import { pode } from "@/lib/permissoes";
import { SaldoDasContas } from "./verba/saldo-das-contas";
import { PainelDaVerba } from "./verba/painel-da-verba";
import type { Anuncios, Recargas, SaudeDaConta, SituacaoDaVerba } from "./verba/tipos";
import { oQueFunciona, oQueTrocar } from "@/lib/inicio/leitura-simples";
import { CartaoDoAnuncio } from "../dashboard/inicio/inicio-simples";
import { campanhasParaOInicio } from "./leitura";

export const metadata = { title: "Anúncios" };

interface Busca {
  periodo?: string;
  days?: string;
  de?: string;
  ate?: string;
  compararDe?: string;
  compararAte?: string;
  aba?: string;
  /** O filtro de objetivo: vendas, local ou audiencia. */
  objetivo?: string;
  /** As colunas da tabela, separadas por vírgula. Sem elas, vale a sugestão pelo objetivo. */
  metricas?: string;
}

/**
 * Campanhas, igual para todo cliente: quem mede leads, quem é só presença
 * local e quem tem os dois veem a mesma tela, com o resultado medido pelo
 * objetivo de cada campanha.
 */
export default async function CampanhasPage({ searchParams }: { searchParams: Promise<Busca> }) {
  const params = await searchParams;
  const sessao = await sessaoAtual();
  const { organization, metaEmUso, areas } = sessao;
  // Quem vê só a verba não tem as campanhas: vai direto ao extrato.
  if (areas !== null && !areas.includes("campanhas") && areas.includes("verba")) {
    redirect("/anuncios/verba");
  }
  const veVerba = podeVer(areas, "/anuncios/verba");

  // O período global, o mesmo das outras abas.
  const global = await periodoGlobal(params);
  const periodo = { de: global.de, ate: global.ate };
  const comparacao = leIntervalo(params.compararDe, params.compararAte);

  const query = new URLSearchParams({ de: periodo.de, ate: periodo.ate });
  if (comparacao) {
    query.set("compararDe", comparacao.de);
    query.set("compararAte", comparacao.ate);
  }

  const podeControlar = pode(sessao, "ad.manage");
  const [busca, conexao, frescor, perfil, verba, controleDoGoogle] = await Promise.all([
    buscaCampanhas({ periodo, comparacao: comparacaoDoDetalhe(periodo, comparacao), foco: organization.foco }),
    conexaoDoWhatsApp(),
    // De quando é o gasto. Opcional: sem ele a tela continua, só sem a linha.
    apiFetch<Frescor>("/analytics/frescor").catch(() => null),
    apiFetch<{ perfil: PerfilDoNegocio | null }>("/organizations/current/perfil")
      .then((r) => r.perfil)
      .catch(() => null),
    // A verba na mesma tela: saldo, dias restantes e o combinado do mês.
    // Opcional: uma falha aqui tira o bloco, e não a tela.
    veVerba ? buscaVerba(periodo, Boolean(metaEmUso)).catch(() => null) : Promise.resolve(null),
    // Pausar e ativar no Google só aparece quando o servidor tem o acesso.
    podeControlar
      ? apiFetch<{ disponivel: boolean }>("/controle-do-google-ads/disponivel")
          .then((r) => r.disponivel)
          .catch(() => false)
      : Promise.resolve(false),
  ]);
  const { dados } = busca;
  const vocabulario = await vocabularioAtual();

  // Todos os leads do período, e não só os ligados a campanha: um lead sem
  // campanha também prova que o WhatsApp estava recebendo.
  const medicao = medicaoDeLeads({
    conexao,
    ate: periodo.ate,
    leads: dados.totais.leads + dados.semCampanha.atual,
  });

  // A sugestão sai das campanhas do período escolhido, pesadas pelo que
  // cada uma investiu: é o objetivo de onde o dinheiro está.
  const sugestao = sugereConjunto(
    dados.campanhas.flatMap((linha) =>
      linha.atual ? [{ objetivo: linha.objetivo, gastoCentavos: linha.atual.gastoCentavos }] : [],
    ),
  );
  const escolhidas = leMetricas(params.metricas);

  const linhasPorResultado = montaLinhas(busca, { medido: medicao === "medido", foco: organization.foco, vocabulario });
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const diasDecorridos =
    hoje >= periodo.de && hoje <= periodo.ate
      ? Math.round((Date.parse(hoje) - Date.parse(periodo.de)) / 86_400_000) + 1
      : null;

  // A leitura do Início no topo: o anúncio que funciona e o que precisa
  // trocar. Só com o WhatsApp medindo, porque os cartões contam clientes.
  const campanhasDaLeitura = medicao === "medido" ? campanhasParaOInicio(dados.campanhas) : [];
  const funciona = oQueFunciona(campanhasDaLeitura);
  const trocar = oQueTrocar(campanhasDaLeitura, funciona);

  return (
    <ExigeArea caminho="/anuncios">
      <CampanhasView
        leitura={
          funciona || trocar ? (
            <>
              {funciona ? <CartaoDoAnuncio tipo="funciona" cartao={funciona} /> : null}
              {trocar ? <CartaoDoAnuncio tipo="trocar" cartao={trocar} /> : null}
            </>
          ) : null
        }
        verba={
          verba ? (
            <>
              <SaldoDasContas
                saude={verba.saude}
                metaEmUso={Boolean(metaEmUso)}
                recargas={verba.recargas}
                linhas={linhasPorResultado}
                vocabulario={vocabulario}
                diasDecorridos={diasDecorridos}
                podeRegistrar={pode(sessao, "budget.manage")}
              />
              <PainelDaVerba
                compacto
                situacao={verba.situacao}
                gastoDeHoje={verba.anuncios.porDia.find((dia) => dia.dia === hoje)?.gastoCentavos ?? null}
              />
            </>
          ) : null
        }
        dados={dados}
        medicao={medicao}
        desdeDoWhatsApp={conexao ? inicioDaMedicao(conexao) : null}
        frescor={frescor}
        metricas={escolhidas ?? metricasDoConjunto(sugestao.conjunto)}
        escolhaManual={escolhidas !== null}
        sugestao={sugestao}
        busca={query.toString()}
        linhas={linhasPorResultado}
        objetivoInicial={leObjetivo(params.objetivo)}
        comparacaoEscolhida={comparacao}
        periodoGlobal={global}
        metaEmUso={Boolean(metaEmUso)}
        perfilDoNegocio={resumoDoPerfil(perfil)}
        vocabulario={vocabulario}
        controleDoGoogle={controleDoGoogle}
      />
    </ExigeArea>
  );
}

/** O que a tela de Anúncios mostra da verba. O extrato completo fica em Anúncios → Extrato da verba. */
async function buscaVerba(periodo: { de: string; ate: string }, metaEmUso: boolean) {
  const [situacao, saude, recargas, anuncios] = await Promise.all([
    apiFetch<SituacaoDaVerba | null>("/verbas/resumo"),
    metaEmUso ? apiFetch<SaudeDaConta | null>("/integrations/meta/saude").catch(() => null) : Promise.resolve(null),
    apiFetch<Recargas>("/verbas/recargas").catch(() => null),
    apiFetch<Anuncios>(`/analytics/anuncios?de=${periodo.de}&ate=${periodo.ate}`),
  ]);
  return { situacao, saude, recargas, anuncios };
}

/** O que a análise vai saber do negócio, numa frase; null quando ninguém preencheu. */
function resumoDoPerfil(perfil: PerfilDoNegocio | null): string | null {
  if (!perfil) return null;
  const nome = (chave: string) => OBJETIVOS_DO_NEGOCIO.find((o) => o.chave === chave)?.rotulo.toLowerCase();
  const partes = [
    perfil.tipoDeNegocio,
    perfil.objetivoPrincipal ? `objetivo principal ${nome(perfil.objetivoPrincipal)}` : null,
    perfil.regiao ? `região ${perfil.regiao}` : null,
    perfil.margemPercentual !== null ? `margem de ${perfil.margemPercentual}%` : null,
  ].filter(Boolean);
  return partes.length ? partes.join(", ") : null;
}
