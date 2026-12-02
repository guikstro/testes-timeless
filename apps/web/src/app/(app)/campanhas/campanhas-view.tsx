import type { Vocabulario } from "@/lib/vocabulario";
import { ReactNode } from "react";
import Link from "next/link";
import { AvisoDeMedicao } from "@/components/aviso-de-medicao";
import { AvisoDeCobertura, comparavel } from "@/components/aviso-de-cobertura";
import { Badge } from "@/components/ui/badge";
import { Delta } from "@/components/ui/delta";
import { Frescor } from "@/components/ui/frescor";
import { GrupoDePilulas } from "@/components/ui/pill-group";
import { formatCentsAsBRL } from "@/lib/currency";
import { Medicao } from "@/lib/medicao-de-leads";
import {
  formataDia,
  Intervalo,
  intervaloDoMes,
  MESES_CURTOS,
  mesAnterior,
  mesDoIntervalo,
  rotuloDoIntervalo,
} from "@/lib/periodo";
import {
  Conjunto,
  DEFINICAO,
  formataTaxa,
  Metrica,
  metricasDoConjunto,
  rotuloDoObjetivo,
} from "@/lib/campanhas/metricas";
import { CampanhaComparada, DesempenhoDeCampanha, DesempenhoDeCampanhas } from "./tipos";
import { CampanhasPorResultado } from "./campanhas-por-resultado";
import { CanaisConectados } from "./canais-conectados";
import type { LinhaDeCampanha } from "./linhas-por-resultado";
import { reais, type Objetivo } from "@/lib/campanhas/resultado";
import { SeletorDeColunas } from "./seletor-de-colunas";
import { resumoDaMetrica, retorno, Resumo, SEM_DADO, somaAnteriores } from "./metricas-ui";

export { Resumo };

/**
 * Separado da página pelo mesmo motivo da tela de relatório: a página busca no
 * servidor, esta vista só desenha, e assim a apresentação pode ser conferida
 * sem depender de dados reais.
 *
 * A tela responde uma pergunta só: de cada campanha, quanto saiu e quanto
 * voltou. Por isso a ordem das colunas segue o caminho do dinheiro, do gasto
 * à conversa que a Meta abriu, ao lead que chegou aqui, à venda.
 */
export function CampanhasView({
  dados,
  medicao,
  desdeDoWhatsApp,
  abas,
  frescor = null,
  metricas = metricasDoConjunto("vendas"),
  escolhaManual = false,
  sugestao = { conjunto: "vendas", objetivo: null },
  busca = "",
  nomeDoCliente,
  linhas,
  objetivoInicial = null,
  comparacaoEscolhida,
  perfilDoNegocio = null,
  vocabulario,
}: {
  dados: DesempenhoDeCampanhas;
  medicao: Medicao;
  desdeDoWhatsApp: string | null;
  /** Leads e presença local, para quem tem os dois focos. */
  abas?: ReactNode;
  /** De quando é o gasto que chegou da Meta e do Google. */
  frescor?: Frescor | null;
  /** As colunas da tabela, na ordem do catálogo. */
  metricas?: Metrica[];
  /** Falso quando as métricas vieram da sugestão pelo objetivo, e não de uma escolha. */
  escolhaManual?: boolean;
  sugestao?: { conjunto: Conjunto; objetivo: string | null };
  /** O período da URL, sem as métricas, para os links da escolha não o perderem. */
  busca?: string;
  /** O nome do cliente, no cabeçalho. */
  nomeDoCliente?: string;
  /** As campanhas por resultado, já montadas no servidor. */
  linhas: LinhaDeCampanha[];
  objetivoInicial?: Objetivo | null;
  /**
   * A comparação que a pessoa escolheu. Os dados podem vir com outra (o
   * período equivalente, para o detalhe da campanha), mas a tabela técnica e
   * o seletor seguem só a escolhida.
   */
  comparacaoEscolhida: Intervalo | null;
  /** O perfil do negócio numa frase, para a análise dizer o que considera. */
  perfilDoNegocio?: string | null;
  /** As palavras do negócio (contrato, paciente, pedido...). */
  vocabulario?: Vocabulario;
}) {
  const { periodo, campanhas, semCampanha, totais } = dados;
  const comparacao = comparacaoEscolhida;
  const medido = medicao === "medido";

  // Com um dos períodos começando antes do primeiro dia com número, a
  // porcentagem compararia um mês com alguns dias: fica de fora, e o aviso diz.
  const comVariacao = comparacao !== null && comparavel(dados.parcial);

  // Os totais do período de comparação saem das próprias linhas: a API já
  // devolve os dois lados de cada campanha, e somá-los aqui evita uma segunda
  // rota que diria a mesma coisa.
  const anteriores = comVariacao ? somaAnteriores(campanhas) : null;

  /*
    Campanha criada à mão sem o id real da plataforma nunca casa com lead
    nenhum: o cruzamento usa o id que vem no clique. Sem este aviso, a linha
    com gasto e zero leads é lida como "a campanha não converte", quando o
    problema é de configuração.
  */
  const semIdDaPlataforma = campanhas.filter(
    (linha) =>
      linha.externalId.startsWith("manual:") &&
      linha.atual !== null &&
      linha.atual.gastoCentavos > 0 &&
      linha.atual.leads === 0,
  ).length;

  // O investimento abre sempre; os outros quatro cartões seguem a escolha.
  const cartoes = metricas.slice(0, 4);
  const totalInvestido = linhas.reduce((soma, l) => soma + l.gastoCentavos, 0);
  const canais = new Set(linhas.map((l) => l.plataforma)).size;

  return (
    <div className="mx-auto max-w-6xl">
      {abas}
      {/* Cabeçalho compacto: de quem é, o que é e de quando é. */}
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {nomeDoCliente ? <p className="truncate text-apoio text-ink-mute">{nomeDoCliente}</p> : null}
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Campanhas</h1>
          <p className="mt-0.5 text-corpo text-ink-mute">Quanto cada campanha investiu e o que trouxe de volta.</p>
        </div>
        <SeletorDePeriodo
          periodo={periodo}
          comparacao={comparacao}
          metricas={escolhaManual ? metricas.join(",") : undefined}
        />
      </header>

      <AvisoDeMedicao medicao={medicao} desde={desdeDoWhatsApp} conversasNaPlataforma={totais.conversasNaPlataforma} />

      <AvisoDeCobertura
        cobertura={dados.cobertura}
        parcial={dados.parcial}
        periodo={periodo}
        comparacao={comparacao}
        className="mb-5"
      />

      <CanaisConectados frescor={frescor} porPlataforma={porPlataforma(linhas)} />

      {linhas.length ? (
        <p className="mb-4 mt-4 text-destaque text-ink-soft">
          <span className="font-display font-semibold tabular-nums text-ink">{reais(totalInvestido)}</span>{" "}
          investidos em {linhas.length} {linhas.length === 1 ? "campanha" : "campanhas"}
          {canais > 1 ? ` e ${canais} canais` : ""}.
        </p>
      ) : (
        <div className="mt-4" />
      )}

      <div className="mb-10">
        <CampanhasPorResultado
          linhas={linhas}
          objetivoInicial={objetivoInicial}
          medido={medido}
          rotuloDoPeriodo={rotuloDoIntervalo(periodo)}
          rotuloDaComparacao={dados.comparacao ? rotuloDoIntervalo(dados.comparacao) : null}
          perfilDoNegocio={perfilDoNegocio}
          vocabulario={vocabulario}
        />
      </div>

      {/*
        As métricas da plataforma ficam guardadas: quem cuida dos anúncios
        abre; quem só quer saber se o dinheiro voltou, não precisa.
      */}
      <details className="group">
        <summary className="focus-ring mx-auto mb-5 flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-full border border-line bg-panel px-4 py-2 text-corpo font-medium text-ink-soft transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">Ver métricas técnicas</span>
          <span className="hidden group-open:inline">Esconder métricas técnicas</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden>
            <path d="M6 9l6 6 6-6" />
          </svg>
        </summary>

        <SeletorDeColunas metricas={metricas} escolhaManual={escolhaManual} sugestao={sugestao} busca={busca} />

        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Resumo
            titulo="Investimento"
            valor={formatCentsAsBRL(totais.gastoCentavos)}
            atual={totais.gastoCentavos}
            anterior={anteriores?.gastoCentavos}
          />
          {cartoes.map((metrica) => (
            <Resumo key={metrica} {...resumoDaMetrica(metrica, totais, anteriores, medido)} />
          ))}
        </div>

        {campanhas.length === 0 ? (
          <div className="surface p-8 text-center">
            <p className="text-corpo text-ink-soft">Nenhuma campanha com gasto ou lead em {rotuloDoIntervalo(periodo)}.</p>
            <p className="mt-1.5 text-apoio text-ink-mute">
              Conecte a Meta em Integrações, ou lance o gasto por CSV ou à mão, para as campanhas aparecerem aqui.
            </p>
          </div>
        ) : (
          <Tabela
            campanhas={campanhas}
            metricas={metricas}
            medido={medido}
            rotuloDaComparacao={comparacao ? rotuloDoIntervalo(comparacao) : null}
            comVariacao={comVariacao}
          />
        )}

        {/*
          As definições ficam ao pé da tabela, uma vez só, em vez de repetidas em
          cada cabeçalho: é a primeira coisa que alguém procura quando dois
          números parecidos não batem. Só as das colunas à vista.
        */}
        <dl className="mt-5 grid gap-x-8 gap-y-3 text-apoio leading-relaxed text-ink-mute md:grid-cols-3">
          {metricas.map((metrica) => (
            <div key={metrica}>
              <dt className="font-semibold text-ink-soft">{DEFINICAO[metrica].rotulo}</dt>
              <dd>{DEFINICAO[metrica].definicao}</dd>
            </div>
          ))}
        </dl>
      </details>

      {/*
        A soma das linhas não fecha com o total de leads da organização, e uma
        tabela que não diz isso passa a impressão de que as campanhas respondem
        por tudo o que entra.
      */}
      {medido && semCampanha.atual > 0 ? (
        <p className="mt-4 text-apoio leading-relaxed text-ink-mute">
          Mais {semCampanha.atual} {semCampanha.atual === 1 ? "lead entrou" : "leads entraram"} no período sem campanha
          identificada, por mensagem direta ou por clique sem rastreio.{" "}
          {semCampanha.atual === 1 ? "Ele não entra" : "Eles não entram"} em nenhuma linha acima.
        </p>
      ) : null}

      {semIdDaPlataforma > 0 && (
        <p className="mt-2 text-apoio leading-relaxed text-ink-mute">
          {semIdDaPlataforma === 1 ? "Uma campanha aparece" : `${semIdDaPlataforma} campanhas aparecem`} com gasto e
          nenhum lead porque {semIdDaPlataforma === 1 ? "foi criada" : "foram criadas"} sem o id da plataforma. O lead
          é ligado à campanha pelo id que chega no clique, então preencha o id real do Google Ads ou do Meta ao criar a
          campanha, e use links de rastreio que carreguem esse id.
        </p>
      )}
    </div>
  );
}

/**
 * O período numa linha só.
 *
 * Eram dois calendários de doze meses lado a lado, ocupando meia tela antes
 * do primeiro número. Quase toda consulta é "este mês" ou "o mês passado", e
 * quase toda comparação é contra o mês anterior ou o mesmo mês do ano
 * anterior: as setas e três opções cobrem isso sem grade nenhuma.
 */
export function SeletorDePeriodo({
  periodo,
  comparacao,
  aba,
  metricas,
}: {
  periodo: Intervalo;
  comparacao: Intervalo | null;
  /** A aba da tela, que a troca de mês não pode perder. */
  aba?: string;
  /** As métricas escolhidas, que a troca de mês também não pode perder. */
  metricas?: string;
}) {
  const mes = mesDoIntervalo(periodo) ?? {
    ano: Number(periodo.de.slice(0, 4)),
    mes: Number(periodo.de.slice(5, 7)),
  };
  const anterior = mesAnterior(mes.ano, mes.mes);
  const seguinte = mes.mes === 12 ? { ano: mes.ano + 1, mes: 1 } : { ano: mes.ano, mes: mes.mes + 1 };

  const mesPassado = intervaloDoMes(anterior.ano, anterior.mes);
  const anoPassado = intervaloDoMes(mes.ano - 1, mes.mes);

  function url(p: Intervalo, c: Intervalo | null) {
    const params = new URLSearchParams({ de: p.de, ate: p.ate });
    if (aba) params.set("aba", aba);
    if (metricas) params.set("metricas", metricas);
    if (c) {
      params.set("compararDe", c.de);
      params.set("compararAte", c.ate);
    }
    return `/campanhas?${params.toString()}`;
  }

  // Ao trocar de mês a comparação acompanha: "contra o mês anterior" continua
  // querendo dizer o anterior ao novo, e não o anterior ao antigo.
  function comparacaoPara(novo: { ano: number; mes: number }): Intervalo | null {
    if (!comparacao) return null;
    if (igual(comparacao, anoPassado)) return intervaloDoMes(novo.ano - 1, novo.mes);
    const antesDoNovo = mesAnterior(novo.ano, novo.mes);
    return intervaloDoMes(antesDoNovo.ano, antesDoNovo.mes);
  }

  const ativo = !comparacao
    ? "nenhuma"
    : igual(comparacao, mesPassado)
      ? "mes"
      : igual(comparacao, anoPassado)
        ? "ano"
        : null;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="surface flex items-center gap-1 rounded-full p-1">
        <SetaDeMes href={url(intervaloDoMes(anterior.ano, anterior.mes), comparacaoPara(anterior))} direcao="anterior" />
        <span className="min-w-[10.5rem] px-2 text-center text-corpo font-medium text-ink">
          {rotuloDoIntervalo(periodo)}
        </span>
        <SetaDeMes href={url(intervaloDoMes(seguinte.ano, seguinte.mes), comparacaoPara(seguinte))} direcao="proximo" />
      </div>

      <GrupoDePilulas
        ativo={ativo}
        opcoes={[
          { chave: "nenhuma", rotulo: "Sem comparar", href: url(periodo, null) },
          { chave: "mes", rotulo: "Mês anterior", href: url(periodo, mesPassado) },
          { chave: "ano", rotulo: `${MESES_CURTOS[mes.mes - 1]} de ${mes.ano - 1}`, href: url(periodo, anoPassado) },
        ]}
      />
    </div>
  );
}

function igual(a: Intervalo, b: Intervalo): boolean {
  return a.de === b.de && a.ate === b.ate;
}

function SetaDeMes({ href, direcao }: { href: string; direcao: "anterior" | "proximo" }) {
  return (
    <Link
      href={href}
      aria-label={direcao === "anterior" ? "Mês anterior" : "Mês seguinte"}
      className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-mute transition-all duration-200 ease-soft hover:bg-ink/[0.06] hover:text-ink active:scale-95"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4"
        aria-hidden
      >
        {direcao === "anterior" ? <path d="M15 18l-6-6 6-6" /> : <path d="M9 18l6-6-6-6" />}
      </svg>
    </Link>
  );
}

const PLATAFORMAS: Record<string, string> = { GOOGLE: "Google Ads", META: "Meta Ads" };

export const STATUS: Record<string, { rotulo: string; tom: "success" | "neutral" }> = {
  ACTIVE: { rotulo: "Ativa", tom: "success" },
  PAUSED: { rotulo: "Pausada", tom: "neutral" },
  ARCHIVED: { rotulo: "Arquivada", tom: "neutral" },
  DELETED: { rotulo: "Excluída", tom: "neutral" },
};

/** Largura mínima pelo número de colunas: quem rola é a tabela, nunca a página. */
function larguraMinima(colunas: number): string {
  if (colunas <= 4) return "min-w-[40rem]";
  if (colunas <= 7) return "min-w-[60rem]";
  return "min-w-[80rem]";
}

function Tabela({
  campanhas,
  metricas,
  medido,
  rotuloDaComparacao,
  comVariacao,
}: {
  campanhas: CampanhaComparada[];
  metricas: Metrica[];
  medido: boolean;
  /** Null quando nenhum período de comparação foi escolhido. */
  rotuloDaComparacao: string | null;
  /** Falso também quando a comparação tem dias sem número: a linha ainda diz de onde vem, sem porcentagem. */
  comVariacao: boolean;
}) {
  return (
    <div className="surface overflow-hidden">
      {/* A tabela é larga de propósito; quem rola é ela, nunca a página. */}
      <div className="overflow-x-auto">
        <table className={`w-full ${larguraMinima(metricas.length)} text-corpo`}>
          <thead>
            <tr className="border-b border-line text-left text-apoio font-medium text-ink-mute">
              <th className="px-4 py-3 font-semibold">Campanha</th>
              <th className="px-4 py-3 text-right font-semibold">Investimento</th>
              {metricas.map((metrica) => (
                <th key={metrica} className="px-4 py-3 text-right font-semibold">
                  {DEFINICAO[metrica].rotulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {campanhas.map((linha) => (
              <Linha
                key={linha.externalId}
                linha={linha}
                metricas={metricas}
                medido={medido}
                rotuloDaComparacao={rotuloDaComparacao}
                comVariacao={comVariacao}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Linha({
  linha,
  metricas,
  medido,
  rotuloDaComparacao,
  comVariacao,
}: {
  linha: CampanhaComparada;
  metricas: Metrica[];
  medido: boolean;
  rotuloDaComparacao: string | null;
  comVariacao: boolean;
}) {
  // Uma campanha ausente do período escolhido continua na tabela: "não rodou"
  // é metade da explicação de uma queda, e some-la esconderia justamente isso.
  const ausente = linha.atual === null;
  const dados = linha.atual ?? linha.anterior!;
  const status = STATUS[linha.status];
  const objetivo = rotuloDoObjetivo(linha.objetivo);

  // As colunas que dependem do WhatsApp vêm juntas no fim (é a ordem do
  // catálogo), então sem medida elas viram uma célula só.
  const daPlataforma = metricas.filter((metrica) => DEFINICAO[metrica].daPlataforma);
  const doWhatsApp = metricas.filter((metrica) => !DEFINICAO[metrica].daPlataforma);

  return (
    <tr className={`border-b border-line/60 last:border-0 ${ausente ? "opacity-55" : ""}`}>
      <td className="px-4 py-3.5 align-top">
        <p className="font-medium text-ink">{linha.nome}</p>
        {/*
          Status e data de criação logo abaixo do nome: a Meta aceita duas
          campanhas com o mesmo nome, e é comum duplicar uma para testar. Sem
          isto, as duas linhas pareciam a mesma campanha repetida.
        */}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-rotulo text-ink-mute">
          {status ? (
            <Badge tone={status.tom} dot>
              {status.rotulo}
            </Badge>
          ) : null}
          <span>{PLATAFORMAS[linha.plataforma] ?? linha.plataforma}</span>
          {/* O objetivo diz por qual número a campanha deve ser julgada. */}
          {objetivo ? <span>{objetivo}</span> : null}
          {linha.criadaNaPlataformaEm ? <span>criada em {formataDia(linha.criadaNaPlataformaEm)}</span> : null}
        </div>
        {dados.ativo && (
          <p className="mt-1 text-rotulo text-ink-mute">
            {dados.ativo.dias === 1
              ? `Gasto em 1 dia (${formataDia(dados.ativo.de)})`
              : `Gasto em ${dados.ativo.dias} dias, de ${formataDia(dados.ativo.de)} a ${formataDia(dados.ativo.ate)}`}
          </p>
        )}
        {/*
          Sem dizer de onde vêm, os números desta linha seriam lidos como se
          fossem do período escolhido, que é justamente o período em que a
          campanha não existiu.
        */}
        {ausente && (
          <p className="mt-1 text-rotulo text-ink-mute">
            Não rodou no período escolhido. Os números ao lado são de {rotuloDaComparacao}.
          </p>
        )}
      </td>

      <Numero
        valor={formatCentsAsBRL(dados.gastoCentavos)}
        variacao={comVariacao ? linha.variacao?.gastoCentavos : undefined}
      />
      {daPlataforma.map((metrica) => (
        <CelulaDaMetrica key={metrica} metrica={metrica} dados={dados} linha={linha} temComparacao={comVariacao} />
      ))}
      {doWhatsApp.length === 0 ? null : medido ? (
        doWhatsApp.map((metrica) => (
          <CelulaDaMetrica key={metrica} metrica={metrica} dados={dados} linha={linha} temComparacao={comVariacao} />
        ))
      ) : (
        <ColunasSemMedida colunas={doWhatsApp.length} />
      )}
    </tr>
  );
}

/**
 * A variação de um número entre os dois períodos, quando os dois têm o número.
 *
 * Sem um dos lados não há variação: comparar com "não sabemos" inventaria uma
 * subida ou uma queda.
 */
function variacaoEntre(linha: CampanhaComparada, valor: (dados: DesempenhoDeCampanha) => number | null) {
  if (!linha.atual || !linha.anterior) return undefined;
  const atual = valor(linha.atual);
  const anterior = valor(linha.anterior);
  if (atual === null || anterior === null) return undefined;
  return { delta: anterior === 0 ? null : (atual - anterior) / anterior, anterior };
}

function CelulaDaMetrica({
  metrica,
  dados,
  linha,
  temComparacao,
}: {
  metrica: Metrica;
  dados: DesempenhoDeCampanha;
  linha: CampanhaComparada;
  temComparacao: boolean;
}) {
  const variacao = (valor: (d: DesempenhoDeCampanha) => number | null) =>
    temComparacao ? variacaoEntre(linha, valor) : undefined;
  const piso =
    !dados.entregaCompleta && dados.impressoes !== null ? "no mínimo, falta dado de alguns dias" : undefined;
  const inteiro = (numero: number | null) => (numero === null ? SEM_DADO : numero.toLocaleString("pt-BR"));
  const dinheiro = (centavos: number | null, semBase: string) =>
    centavos !== null ? formatCentsAsBRL(centavos) : semBase;

  switch (metrica) {
    case "impressoes":
      return (
        <Numero
          valor={inteiro(dados.impressoes)}
          apagado={dados.impressoes === null}
          variacao={variacao((d) => d.impressoes)}
          nota={piso}
        />
      );
    case "cliques":
      return (
        <Numero
          valor={inteiro(dados.cliques)}
          apagado={dados.cliques === null}
          variacao={variacao((d) => d.cliques)}
          nota={piso}
        />
      );
    case "cpm":
      return (
        <Numero
          valor={dinheiro(dados.cpmCentavos, dados.impressoes === null ? SEM_DADO : "Sem impressão")}
          apagado={dados.cpmCentavos === null}
          variacao={variacao((d) => d.cpmCentavos)}
          invertido
        />
      );
    case "ctr":
      return (
        <Numero
          valor={dados.ctr === null ? (dados.impressoes === null ? SEM_DADO : "Sem impressão") : formataTaxa(dados.ctr)}
          apagado={dados.ctr === null}
          variacao={variacao((d) => d.ctr)}
        />
      );
    case "cpc":
      return (
        <Numero
          valor={dinheiro(dados.cpcCentavos, dados.cliques === null ? SEM_DADO : "Nenhum clique")}
          apagado={dados.cpcCentavos === null}
          variacao={variacao((d) => d.cpcCentavos)}
          invertido
        />
      );
    case "conversas":
      return (
        <Numero
          valor={dados.conversasNaPlataforma === null ? SEM_DADO : String(dados.conversasNaPlataforma)}
          apagado={dados.conversasNaPlataforma === null}
          variacao={variacao((d) => d.conversasNaPlataforma)}
          nota={
            dados.conversasNaPlataforma !== null && !dados.conversasCompletas
              ? "no mínimo, falta dado de alguns dias"
              : undefined
          }
        />
      );
    case "custoPorConversa":
      return (
        <Numero
          valor={dinheiro(
            dados.custoPorConversaCentavos,
            dados.conversasNaPlataforma === null ? SEM_DADO : dados.gastoCentavos > 0 ? "Nenhuma conversa" : "Sem gasto",
          )}
          apagado={dados.custoPorConversaCentavos === null}
          variacao={variacao((d) => d.custoPorConversaCentavos)}
          invertido
        />
      );
    case "leads":
      return (
        <Numero
          valor={String(dados.leads)}
          variacao={temComparacao ? linha.variacao?.leads : undefined}
          nota={
            dados.qualificados > 0
              ? `${dados.qualificados} ${dados.qualificados === 1 ? "qualificado" : "qualificados"}`
              : undefined
          }
        />
      );
    case "custoPorLead":
      return (
        <Numero
          valor={dinheiro(dados.custoPorLeadCentavos, dados.gastoCentavos > 0 ? "Nenhum lead" : "Sem gasto")}
          apagado={dados.custoPorLeadCentavos === null}
          variacao={variacao((d) => d.custoPorLeadCentavos)}
          invertido
        />
      );
    case "vendas":
      return (
        <Numero
          valor={String(dados.vendas)}
          variacao={temComparacao ? linha.variacao?.vendas : undefined}
          nota={dados.custoPorVendaCentavos !== null ? `${formatCentsAsBRL(dados.custoPorVendaCentavos)} cada` : undefined}
        />
      );
    case "receita":
      return (
        <Numero
          valor={formatCentsAsBRL(dados.receitaCentavos)}
          variacao={temComparacao ? linha.variacao?.receitaCentavos : undefined}
          nota={
            dados.vendasSemValor > 0
              ? `${dados.vendasSemValor} ${dados.vendasSemValor === 1 ? "venda" : "vendas"} sem valor registrado`
              : undefined
          }
        />
      );
    case "retorno":
      return (
        <Numero
          valor={retorno(dados.receitaCentavos, dados.gastoCentavos, dados.vendas)}
          apagado={dados.gastoCentavos <= 0 || dados.vendas === 0}
        />
      );
  }
}

/**
 * As colunas que dependem do WhatsApp, quando não há medida.
 *
 * Uma célula só, atravessando todas: repetir "sem medida" em cada uma enchia a
 * tabela de ruído, e o que precisa ser dito é uma frase, uma vez. Escrita por
 * extenso, e não com traço, porque um hífen numa célula é lido como zero.
 */
function ColunasSemMedida({ colunas }: { colunas: number }) {
  return (
    <td colSpan={colunas} className="px-4 py-3.5 text-center align-top text-apoio text-ink-mute">
      Sem medida até o WhatsApp estar recebendo
    </td>
  );
}

export function Numero({
  valor,
  variacao,
  nota,
  apagado = false,
  invertido = false,
}: {
  valor: string;
  variacao?: { delta: number | null; anterior: number };
  nota?: string;
  apagado?: boolean;
  /** Para custo: subir é ruim. */
  invertido?: boolean;
}) {
  return (
    <td
      className={`whitespace-nowrap px-4 py-3.5 text-right align-top tabular-nums ${
        apagado ? "text-apoio text-ink-mute" : "text-ink"
      }`}
    >
      <span className="block">{valor}</span>
      {variacao && (
        <span className="mt-0.5 block">
          <Delta delta={variacao.delta} invertido={invertido} />
        </span>
      )}
      {nota && <span className="mt-0.5 block whitespace-normal text-rotulo font-normal text-ink-mute">{nota}</span>}
    </td>
  );
}

/** Gasto e campanhas de cada canal no período, para os cartões dos canais. */
function porPlataforma(linhas: LinhaDeCampanha[]): Map<string, { gastoCentavos: number; campanhas: number }> {
  const mapa = new Map<string, { gastoCentavos: number; campanhas: number }>();
  for (const linha of linhas) {
    const atual = mapa.get(linha.plataforma) ?? { gastoCentavos: 0, campanhas: 0 };
    mapa.set(linha.plataforma, { gastoCentavos: atual.gastoCentavos + linha.gastoCentavos, campanhas: atual.campanhas + 1 });
  }
  return mapa;
}
