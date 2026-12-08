import { Injectable } from "@nestjs/common";
import { AdPlatform } from "@prisma/client";
import { Content, FunctionDeclaration, Type } from "@google/genai";
import { PrismaService } from "../common/prisma/prisma.service";
import { hojeLocal } from "../common/tempo";
import { MetricasService } from "../metricas/metricas.service";
import { Metricas } from "../metricas/calculo";
import { diasDoGasto, instantesDo, Periodo } from "../metricas/periodo";
import { IaIndisponivel, IaService, MotivoDeIaIndisponivel } from "./ia.service";
import { REGRA_DE_PLURAL, corrigePlural } from "./texto";
import { leSkyGuardada, Personalizacao, personalizacaoSalva } from "../sky/pecas";

/**
 * O chat do painel. A IA não vê o banco: ela pede números por três funções
 * sobre a camada única de métricas, e só pode responder com o que elas
 * devolvem. Nenhuma função devolve nome, telefone ou texto de conversa.
 */

export interface MensagemDoChat {
  papel: "pessoa" | "ia";
  texto: string;
}

/** Os números que a IA consultou, montados pelo código e não pela IA. */
export interface ConsultaFeita {
  titulo: string;
  periodo: Periodo | null;
  linhas: { rotulo: string; valor: string }[];
}

export interface RespostaDoChat {
  resposta: string | null;
  motivo: MotivoDeIaIndisponivel | null;
  consultas: ConsultaFeita[];
}

const RODADAS = 4;
const LIMITE_DO_HISTORICO = 6;
const LIMITE_DO_TEXTO = 1000;
const MAXIMO_DE_DIAS = 366;

const PERIODO = {
  de: { type: Type.STRING, description: "Primeiro dia, AAAA-MM-DD, inclusivo." },
  ate: { type: Type.STRING, description: "Último dia, AAAA-MM-DD, inclusivo." },
};

export const FUNCOES: FunctionDeclaration[] = [
  {
    name: "metricas_do_periodo",
    description:
      "Números do painel num período: conversas (contatos novos), conversas de anúncio, de link e diretas, clientes, " +
      "vendas confirmadas e a confirmar, receita, investido, custo por conversa e por cliente, cliques. " +
      "Para comparar dois períodos, chame duas vezes.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        ...PERIODO,
        plataforma: { type: Type.STRING, enum: ["META", "GOOGLE"], description: "Só uma plataforma de anúncio. Omita para todas." },
      },
      required: ["de", "ate"],
    },
  },
  {
    name: "investimento_por_campanha",
    description: "Quanto cada campanha gastou no período e em quantos dias teve gasto.",
    parameters: { type: Type.OBJECT, properties: PERIODO, required: ["de", "ate"] },
  },
  {
    name: "links_rastreaveis",
    description: "Cliques e contatos de cada link rastreável no período.",
    parameters: { type: Type.OBJECT, properties: PERIODO, required: ["de", "ate"] },
  },
];

const reais = (centavos: number | null) =>
  centavos === null ? "sem dado" : (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Período pedido pela IA, conferido: datas válidas, em ordem, sem futuro e no máximo um ano. */
export function periodoValido(argumentos: Record<string, unknown>, hoje: string): Periodo | null {
  const formato = /^\d{4}-\d{2}-\d{2}$/;
  const de = String(argumentos.de ?? "");
  let ate = String(argumentos.ate ?? "");
  if (!formato.test(de) || !formato.test(ate)) return null;
  if (Number.isNaN(Date.parse(`${de}T12:00:00Z`)) || Number.isNaN(Date.parse(`${ate}T12:00:00Z`))) return null;
  if (ate > hoje) ate = hoje;
  if (de > ate) return null;
  const dias = (Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000 + 1;
  return dias <= MAXIMO_DE_DIAS ? { de, ate } : null;
}

/** O que a IA recebe das métricas: dinheiro já em reais, nulo explicado. */
export function metricasParaAIa(m: Metricas): { dados: Record<string, unknown>; linhas: ConsultaFeita["linhas"] } {
  const linhas: ConsultaFeita["linhas"] = [
    { rotulo: "Conversas (contatos novos)", valor: String(m.conversas) },
    { rotulo: "Conversas de anúncio", valor: String(m.conversasDeAnuncio) },
    { rotulo: "Conversas de link rastreável", valor: String(m.conversasDeLink) },
    { rotulo: "Conversas diretas, sem origem", valor: String(m.conversasDiretas) },
    { rotulo: "Clientes", valor: String(m.clientes) },
    { rotulo: "Vendas confirmadas", valor: String(m.vendasConfirmadas) },
    { rotulo: "Vendas a confirmar", valor: String(m.vendasAConfirmar) },
    { rotulo: "Receita confirmada", valor: reais(m.receitaConfirmadaCentavos) },
    { rotulo: "Investido", valor: reais(m.investidoCentavos) },
    { rotulo: "Custo por conversa de anúncio", valor: reais(m.custoPorConversaCentavos) },
    { rotulo: "Custo por cliente de anúncio", valor: reais(m.custoPorClienteCentavos) },
    { rotulo: "Cliques no link (reais)", valor: String(m.cliquesNoLink) },
    { rotulo: "Cliques no anúncio", valor: m.cliquesNoAnuncio === null ? "sem dado" : String(m.cliquesNoAnuncio) },
  ];
  return {
    dados: {
      ...Object.fromEntries(linhas.map((l) => [l.rotulo, l.valor])),
      "Fora das métricas (não é lead, contato antigo)": m.foraDasMetricas,
      "Clientes vindos de anúncio": m.clientesDeAnuncio,
      "Conversas que a Meta diz ter iniciado": m.conversasSegundoAMeta ?? "sem dado",
    },
    linhas,
  };
}

/** O jeito de responder escolhido na gaveta da Sky. */
const JEITOS: Record<Personalizacao["tom"], string> = {
  direta: "Responda direto ao ponto, em até 3 frases: o número e a decisão, sem rodeio.",
  equilibrada: "Responda em até 5 frases: o número, o porquê e o que fazer.",
  detalhada: "Responda em até 8 frases, explicando o raciocínio: os números, a comparação, onde está a perda e a sugestão.",
};

/** Quem a Sky é para esta conta: nome, jeito e como chama a pessoa. */
export function personalidade(sky: Pick<Personalizacao, "nome" | "tom" | "tratamento">): string[] {
  const linhas = [
    `Seu nome é ${sky.nome}. Se perguntarem quem você é, diga que é ${sky.nome}, a IA do Painel Timeless.`,
    JEITOS[sky.tom] ?? JEITOS.direta,
  ];
  if (sky.tratamento) {
    linhas.push(`Chame a pessoa de "${sky.tratamento}", no máximo uma vez por resposta, no começo.`);
  }
  return linhas;
}

function instrucao(hoje: string, cliente: string, sky: Personalizacao): string {
  return [
    `Você é ${sky.nome}, a IA do Painel Timeless, que mede o caminho anúncio → WhatsApp → venda do cliente ${cliente}.`,
    `Hoje é ${hoje}. "Últimos 30 dias" vai de 29 dias atrás até hoje, inclusive.`,
    "Responda em português do Brasil, em tom profissional, sem emoji e sem exclamação.",
    ...personalidade(sky),
    REGRA_DE_PLURAL,
    "Use SOMENTE números devolvidos pelas funções. Nunca estime, arredonde para cima ou invente um número.",
    "Se as funções não trazem o dado pedido, diga que o painel não tem esse dado.",
    "Escreva valores em reais como as funções devolvem. 'sem dado' significa que não foi medido, não zero.",
    "Conversa é contato novo no período. Venda conta só quando confirmada; 'a confirmar' fica à parte.",
    "Sobre assuntos fora dos números deste cliente, diga em uma frase que só responde sobre o painel.",
  ].join("\n");
}

@Injectable()
export class ChatService {
  constructor(
    private readonly ia: IaService,
    private readonly metricas: MetricasService,
    private readonly prisma: PrismaService,
  ) {}

  async conversa(organizationId: string, pergunta: string, historico: MensagemDoChat[] = []): Promise<RespostaDoChat> {
    const hoje = hojeLocal();
    const organizacao = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { name: true, sky: true },
    });
    const guardada = leSkyGuardada(organizacao?.sky);
    const sky = personalizacaoSalva(guardada.personalizacao, new Set(Object.keys(guardada.ganhas)));
    const conteudos: Content[] = [
      ...historico.slice(-LIMITE_DO_HISTORICO).map((m) => ({
        role: m.papel === "ia" ? "model" : "user",
        parts: [{ text: m.texto.slice(0, LIMITE_DO_TEXTO) }],
      })),
      { role: "user", parts: [{ text: pergunta.slice(0, LIMITE_DO_TEXTO) }] },
    ];
    const consultas: ConsultaFeita[] = [];

    try {
      for (let rodada = 0; rodada < RODADAS; rodada++) {
        const resposta = await this.ia.gera(organizationId, "chat", {
          sistema: instrucao(hoje, organizacao?.name ?? "este cliente", sky),
          conteudos,
          // Na última rodada, sem funções: a IA tem de responder com o que já tem.
          ferramentas: rodada < RODADAS - 1 ? FUNCOES : undefined,
          maxTokens: 600,
        });
        if (resposta.chamadas.length === 0) {
          return { resposta: resposta.texto ? corrigePlural(resposta.texto) : null, motivo: resposta.texto ? null : "falha", consultas };
        }
        conteudos.push({ role: "model", parts: resposta.partes });
        const respostas = [];
        for (const chamada of resposta.chamadas.slice(0, 4)) {
          const resultado = await this.executa(organizationId, chamada.nome, chamada.argumentos, hoje, consultas);
          respostas.push({ functionResponse: { name: chamada.nome, response: { resultado } } });
        }
        conteudos.push({ role: "user", parts: respostas });
      }
      return { resposta: null, motivo: "falha", consultas };
    } catch (erro) {
      if (erro instanceof IaIndisponivel) return { resposta: null, motivo: erro.motivo, consultas };
      throw erro;
    }
  }

  /** Roda uma função pedida pela IA. Argumento inválido volta como erro para ela corrigir. */
  async executa(
    organizationId: string,
    nome: string,
    argumentos: Record<string, unknown>,
    hoje: string,
    consultas: ConsultaFeita[],
  ): Promise<unknown> {
    const periodo = periodoValido(argumentos, hoje);
    if (!periodo) return { erro: `Período inválido. Use AAAA-MM-DD, de até ${MAXIMO_DE_DIAS} dias, sem passar de ${hoje}.` };

    if (nome === "metricas_do_periodo") {
      const plataforma = argumentos.plataforma === "META" || argumentos.plataforma === "GOOGLE" ? (argumentos.plataforma as AdPlatform) : null;
      const m = await this.metricas.doPeriodo(organizationId, periodo, plataforma);
      const { dados, linhas } = metricasParaAIa(m);
      consultas.push({ titulo: plataforma ? `Números (${plataforma === "META" ? "Meta" : "Google"})` : "Números", periodo, linhas });
      return { periodo, ...dados };
    }

    if (nome === "investimento_por_campanha") {
      const dias = diasDoGasto(periodo);
      const campanhas = await this.prisma.campaign.findMany({
        where: { organizationId },
        select: { name: true, platform: true, spend: { where: { date: { gte: dias.de, lte: dias.ate } }, select: { spendCents: true } } },
      });
      const lista = campanhas
        .map((c) => ({
          campanha: c.name,
          plataforma: c.platform,
          diasComGasto: c.spend.length,
          centavos: c.spend.reduce((s, l) => s + l.spendCents, 0),
        }))
        .filter((c) => c.centavos > 0)
        .sort((a, b) => b.centavos - a.centavos)
        .slice(0, 30);
      consultas.push({
        titulo: "Investimento por campanha",
        periodo,
        linhas: lista.map((c) => ({ rotulo: c.campanha, valor: reais(c.centavos) })),
      });
      return { periodo, campanhas: lista.map(({ centavos, ...c }) => ({ ...c, investido: reais(centavos) })) };
    }

    if (nome === "links_rastreaveis") {
      const { inicio, fim } = instantesDo(periodo);
      const links = await this.prisma.$queryRaw<{ nome: string; campanha: string | null; cliques: bigint; contatos: bigint }[]>`
        SELECT tl.name AS nome, tl.default_campaign AS campanha,
               count(DISTINCT tc.id) AS cliques, count(DISTINCT a.lead_id) AS contatos
        FROM tracking_links tl
        LEFT JOIN tracking_clicks tc ON tc.tracking_link_id = tl.id AND tc.clicked_at BETWEEN ${inicio} AND ${fim}
        LEFT JOIN attributions a ON a.tracking_click_id = tc.id
        WHERE tl.organization_id = ${organizationId} AND tl.deleted_at IS NULL
        GROUP BY tl.id ORDER BY count(DISTINCT tc.id) DESC LIMIT 30`;
      const lista = links.map((l) => ({ link: l.nome, campanha: l.campanha, cliques: Number(l.cliques), contatos: Number(l.contatos) }));
      consultas.push({
        titulo: "Links rastreáveis",
        periodo,
        linhas: lista.map((l) => ({ rotulo: l.link, valor: `${l.cliques} cliques, ${l.contatos} contatos` })),
      });
      return { periodo, links: lista, observacao: "Cliques contados sem filtrar robôs; o número limpo está em metricas_do_periodo." };
    }

    return { erro: `Função desconhecida: ${nome}` };
  }
}
