import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { createHash } from "crypto";
import { PrismaService } from "../common/prisma/prisma.service";
import { hojeLocal } from "../common/tempo";
import { MetricasService } from "../metricas/metricas.service";
import { diasDoGasto, Periodo } from "../metricas/periodo";
import { RecursoDeIa } from "./cota";
import { metricasParaAIa } from "./chat.service";
import { IaIndisponivel, IaService, MotivoDeIaIndisponivel } from "./ia.service";
import { REGRA_DE_PLURAL, corrigePlural } from "./texto";

/**
 * Os dois textos que a IA escreve sem ninguém perguntar: a análise do
 * relatório e a leitura do Início. Os dois ficam guardados, para que abrir
 * a mesma tela de novo não gaste cota.
 */

export interface BlocoDaAnalise {
  titulo: string;
  observacao: string;
  interpretacao: string;
  impacto: string;
  decisao: string;
}

export interface AnaliseDoRelatorio {
  blocos: BlocoDaAnalise[];
  geradaEm: string | null;
  motivo: MotivoDeIaIndisponivel | null;
}

/** Para onde cada recomendação leva. A IA escolhe da lista; o endereço é nosso. */
export const ACOES = ["conversas", "campanhas", "verba", "links", "relatorio", "nenhuma"] as const;
export type AcaoDaRecomendacao = (typeof ACOES)[number];

export interface LeituraDoInicio {
  itens: { texto: string; acao: AcaoDaRecomendacao }[];
  geradaEm: string | null;
  motivo: MotivoDeIaIndisponivel | null;
}

const LIMITE_DOS_DADOS = 12_000;

const ESQUEMA_DA_ANALISE = {
  type: "object",
  properties: {
    blocos: {
      type: "array",
      minItems: 1,
      maxItems: 4,
      items: {
        type: "object",
        properties: {
          titulo: { type: "string" },
          observacao: { type: "string" },
          interpretacao: { type: "string" },
          impacto: { type: "string" },
          decisao: { type: "string" },
        },
        required: ["titulo", "observacao", "interpretacao", "impacto", "decisao"],
      },
    },
  },
  required: ["blocos"],
};

const ESQUEMA_DA_LEITURA = {
  type: "object",
  properties: {
    itens: {
      type: "array",
      maxItems: 3,
      items: {
        type: "object",
        properties: { texto: { type: "string" }, acao: { type: "string", enum: [...ACOES] } },
        required: ["texto", "acao"],
      },
    },
  },
  required: ["itens"],
};

const REGRAS_DE_TEXTO =
  "Português do Brasil, tom profissional, frases curtas, sem emoji, sem exclamação, sem frase genérica. " +
  "Use SOMENTE os números dos dados. Nunca invente resultado, causa comprovada ou número. " +
  "Métrica ausente nos dados não foi medida: não a cite nem a trate como zero. " +
  REGRA_DE_PLURAL;

/** Lê o JSON da IA e descarta o que não tem a forma pedida. */
export function blocosValidos(texto: string): BlocoDaAnalise[] {
  try {
    const lido = JSON.parse(texto) as { blocos?: unknown };
    if (!Array.isArray(lido.blocos)) return [];
    return lido.blocos
      .filter(
        (b): b is BlocoDaAnalise =>
          !!b &&
          typeof b === "object" &&
          ["titulo", "observacao", "interpretacao", "impacto", "decisao"].every(
            (k) => typeof (b as Record<string, unknown>)[k] === "string" && ((b as Record<string, string>)[k]).trim() !== "",
          ),
      )
      .slice(0, 4)
      .map((b) => ({
        titulo: corrigePlural(b.titulo.trim()),
        observacao: corrigePlural(b.observacao.trim()),
        interpretacao: corrigePlural(b.interpretacao.trim()),
        impacto: corrigePlural(b.impacto.trim()),
        decisao: corrigePlural(b.decisao.trim()),
      }));
  } catch {
    return [];
  }
}

export function itensValidos(texto: string): LeituraDoInicio["itens"] {
  try {
    const lido = JSON.parse(texto) as { itens?: unknown };
    if (!Array.isArray(lido.itens)) return [];
    return lido.itens
      .filter(
        (i): i is { texto: string; acao: AcaoDaRecomendacao } =>
          !!i &&
          typeof (i as { texto?: unknown }).texto === "string" &&
          (i as { texto: string }).texto.trim() !== "" &&
          (ACOES as readonly string[]).includes((i as { acao?: string }).acao ?? ""),
      )
      .map((i) => ({ texto: corrigePlural(i.texto.trim().replace(/!+/g, ".")), acao: i.acao }))
      .slice(0, 3);
  } catch {
    return [];
  }
}

/** O período de mesmo tamanho logo antes. */
export function periodoAnterior(p: Periodo): Periodo {
  const dia = 86_400_000;
  const de = Date.parse(`${p.de}T12:00:00Z`);
  const ate = Date.parse(`${p.ate}T12:00:00Z`);
  const dias = Math.round((ate - de) / dia) + 1;
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  return { de: iso(de - dias * dia), ate: iso(de - dia) };
}

@Injectable()
export class AnalisesService {
  /** Pedidos em andamento, para duas abas abertas não gastarem cota duas vezes. */
  private readonly emAndamento = new Map<string, Promise<unknown>>();

  constructor(
    private readonly ia: IaService,
    private readonly metricas: MetricasService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * A análise do relatório, a partir do mesmo bloco de dados que a tela
   * mostra em "Dados desta execução". Guardada pelo conteúdo: dados iguais,
   * análise igual, sem novo pedido.
   */
  async analiseDoRelatorio(organizationId: string, dados: string, refazer = false): Promise<AnaliseDoRelatorio> {
    const texto = dados.slice(0, LIMITE_DOS_DADOS);
    const chave = createHash("sha256").update(texto).digest("hex");
    try {
      const { conteudo, geradaEm } = await this.guardado(organizationId, "relatorio", chave, refazer, async () => {
        const resposta = await this.ia.gera(organizationId, "relatorio", {
          sistema:
            "Você escreve a análise de um relatório de tráfego pago para o dono do negócio. " +
            "Cada bloco segue Observação (o fato, com o número) → Interpretação (o que provavelmente significa) → " +
            "Impacto (o efeito no resultado do negócio) → Decisão (uma ação concreta para o próximo período). " +
            "De 2 a 4 blocos, do mais importante para o menos. Título com até 6 palavras. " +
            REGRAS_DE_TEXTO,
          conteudos: [{ role: "user", parts: [{ text: `Dados do período:\n${texto}` }] }],
          esquema: ESQUEMA_DA_ANALISE,
          maxTokens: 1500,
        });
        const blocos = blocosValidos(resposta.texto);
        if (blocos.length === 0) throw new IaIndisponivel("falha");
        return { blocos } as unknown as Prisma.InputJsonObject;
      });
      return { blocos: (conteudo as { blocos: BlocoDaAnalise[] }).blocos, geradaEm, motivo: null };
    } catch (erro) {
      if (erro instanceof IaIndisponivel) return { blocos: [], geradaEm: null, motivo: erro.motivo };
      throw erro;
    }
  }

  /** Até três recomendações sobre os números do período, guardadas pelo dia. */
  async leituraDoInicio(organizationId: string, periodo: Periodo): Promise<LeituraDoInicio> {
    const chave = `${periodo.de}|${periodo.ate}|${hojeLocal()}`;
    try {
      const { conteudo, geradaEm } = await this.guardado(organizationId, "inicio", chave, false, async () => {
        const anterior = periodoAnterior(periodo);
        const dias = diasDoGasto(periodo);
        const [atual, antes, campanhas] = await Promise.all([
          this.metricas.doPeriodo(organizationId, periodo),
          this.metricas.doPeriodo(organizationId, anterior),
          this.prisma.campaign.findMany({
            where: { organizationId },
            select: { name: true, platform: true, spend: { where: { date: { gte: dias.de, lte: dias.ate } }, select: { spendCents: true } } },
          }),
        ]);
        const porCampanha = campanhas
          .map((c) => ({ nome: c.name, plataforma: c.platform, centavos: c.spend.reduce((s, l) => s + l.spendCents, 0) }))
          .filter((c) => c.centavos > 0)
          .sort((a, b) => b.centavos - a.centavos)
          .slice(0, 8)
          .map((c) => `- ${c.nome} (${c.plataforma}): ${(c.centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`);
        const dados = [
          `Período: ${periodo.de} a ${periodo.ate}.`,
          `Números do período: ${JSON.stringify(metricasParaAIa(atual).dados)}`,
          `Período anterior (${anterior.de} a ${anterior.ate}): ${JSON.stringify(metricasParaAIa(antes).dados)}`,
          porCampanha.length ? `Investimento por campanha no período:\n${porCampanha.join("\n")}` : "Sem investimento lançado no período.",
        ].join("\n");
        const resposta = await this.ia.gera(organizationId, "inicio", {
          sistema:
            "Você lê os números de um cliente de tráfego pago e escreve até 3 recomendações para hoje, " +
            "cada uma com o fato e o que fazer, numa frase de até 25 palavras. " +
            "Escolha a ação: conversas (responder contatos), campanhas (ajustar anúncios), verba, links, relatorio, ou nenhuma. " +
            "Sem nada relevante, devolva a lista vazia. " +
            REGRAS_DE_TEXTO,
          conteudos: [{ role: "user", parts: [{ text: dados }] }],
          esquema: ESQUEMA_DA_LEITURA,
          maxTokens: 500,
        });
        return { itens: itensValidos(resposta.texto) } as unknown as Prisma.InputJsonObject;
      });
      const itens = (conteudo as LeituraDoInicio).itens.map((i) => ({ ...i, texto: corrigePlural(i.texto) }));
      return { itens, geradaEm, motivo: null };
    } catch (erro) {
      if (erro instanceof IaIndisponivel) return { itens: [], geradaEm: null, motivo: erro.motivo };
      throw erro;
    }
  }

  /** Devolve o guardado ou gera, guarda e devolve. Falha não fica guardada. */
  private async guardado(
    organizationId: string,
    recurso: RecursoDeIa,
    chave: string,
    refazer: boolean,
    gera: () => Promise<Prisma.InputJsonObject>,
  ): Promise<{ conteudo: unknown; geradaEm: string }> {
    const onde = { organizationId_recurso_chave: { organizationId, recurso, chave } };
    if (!refazer) {
      const existente = await this.prisma.iaRespostaGuardada.findUnique({ where: onde });
      if (existente) return { conteudo: existente.conteudo, geradaEm: existente.createdAt.toISOString() };
    }
    const id = `${organizationId}|${recurso}|${chave}`;
    const pendente = this.emAndamento.get(id);
    if (pendente) return pendente as Promise<{ conteudo: unknown; geradaEm: string }>;

    const trabalho = (async () => {
      const conteudo = await gera();
      const salvo = await this.prisma.iaRespostaGuardada.upsert({
        where: onde,
        create: { organizationId, recurso, chave, conteudo },
        update: { conteudo, createdAt: new Date() },
      });
      return { conteudo: salvo.conteudo, geradaEm: salvo.createdAt.toISOString() };
    })().finally(() => this.emAndamento.delete(id));
    this.emAndamento.set(id, trabalho);
    return trabalho;
  }
}
