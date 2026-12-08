import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../common/prisma/prisma.service";
import { fusoSeguro, hojeLocal } from "../common/tempo";
import { buscaCaixaDeEntrada } from "../conversations/caixa-de-entrada";
import {
  aplicaPedido,
  calculaConquistas,
  Conquista,
  diasDistintos,
  leSkyGuardada,
  maiorSequencia,
  Medidas,
  NOMES_DAS_PECAS,
  Personalizacao,
  personalizacaoSalva,
  Registro,
  REGISTROS,
  SkyGuardada,
} from "./pecas";
import { registraNaSky } from "./registro";

export interface SkyDaConta {
  personalizacao: Personalizacao;
  /** Peças ganhas depois do último aviso visto: "A Sky ganhou o Gorro". */
  avisos: { chave: string; frase: string }[];
}

export interface ConquistasDaConta {
  conquistas: Conquista[];
  liberadas: number;
  total: number;
}

@Injectable()
export class SkyService {
  constructor(private readonly prisma: PrismaService) {}

  private async guardada(organizationId: string) {
    const org = await this.prisma.organization.findUnique({ where: { id: organizationId }, select: { sky: true } });
    return leSkyGuardada(org?.sky);
  }

  private async grava(organizationId: string, sky: Required<SkyGuardada>) {
    await this.prisma.organization.update({
      where: { id: organizationId },
      data: { sky: sky as unknown as Prisma.InputJsonValue },
    });
  }

  /**
   * A Sky da conta. Quem é da conta e abre o painel marca o dia de uso aqui:
   * o layout pede a Sky em toda página, então é o lugar certo para contar
   * "abriu o painel hoje". Visita da equipe Timeless não conta.
   */
  async le(organizationId: string, marcaUso: boolean): Promise<SkyDaConta> {
    if (marcaUso) await this.marcaDiaDeUso(organizationId);
    const sky = await this.guardada(organizationId);
    const liberadas = new Set(Object.keys(sky.ganhas));
    const vistos = sky.avisosVistosEm ? Date.parse(sky.avisosVistosEm) : 0;
    const avisos = Object.entries(sky.ganhas)
      .filter(([, quando]) => Date.parse(quando) > vistos)
      .sort((a, b) => Date.parse(a[1]) - Date.parse(b[1]))
      .map(([chave]) => ({ chave, frase: `A Sky ganhou ${NOMES_DAS_PECAS[chave]?.nome ?? "uma peça nova"}.` }));
    return { personalizacao: personalizacaoSalva(sky.personalizacao, liberadas), avisos };
  }

  async marcaDiaDeUso(organizationId: string, agora = new Date()): Promise<void> {
    const dia = new Date(`${hojeLocal(agora)}T00:00:00.000Z`);
    await this.prisma.diaDeUso.upsert({
      where: { organizationId_dia: { organizationId, dia } },
      create: { organizationId, dia },
      update: {},
    });
  }

  /**
   * Muda a personalização. As peças conferidas são as já ganhas, recalculadas
   * agora: quem acabou de cumprir uma meta não precisa abrir a gaveta antes.
   * Peça trancada é recusada (`PecaTrancada`).
   */
  async atualiza(organizationId: string, pedido: Record<string, unknown>): Promise<Personalizacao> {
    await this.conquistas(organizationId);
    const sky = await this.guardada(organizationId);
    const liberadas = new Set(Object.keys(sky.ganhas));
    const atual = personalizacaoSalva(sky.personalizacao, liberadas);
    const nova = aplicaPedido(atual, pedido, liberadas);
    await this.grava(organizationId, { ...sky, personalizacao: nova });
    return nova;
  }

  async avisosVistos(organizationId: string, agora = new Date()): Promise<void> {
    const sky = await this.guardada(organizationId);
    await this.grava(organizationId, { ...sky, avisosVistosEm: agora.toISOString() });
  }

  async registra(organizationId: string, registro: Registro): Promise<void> {
    if (!(REGISTROS as readonly string[]).includes(registro)) return;
    await registraNaSky(this.prisma, organizationId, registro);
  }

  /** O progresso de cada peça, calculado com os dados de agora. As recém-ganhas ficam gravadas. */
  async conquistas(organizationId: string, agora = new Date()): Promise<ConquistasDaConta> {
    const [sky, medidas] = await Promise.all([this.guardada(organizationId), this.medidas(organizationId, agora)]);
    const { conquistas, novasGanhas } = calculaConquistas(medidas, sky.ganhas, agora);
    if (Object.keys(novasGanhas).length > 0) {
      // Relido antes de gravar, para não apagar um registro que chegou no meio.
      const atual = await this.guardada(organizationId);
      await this.grava(organizationId, { ...atual, ganhas: { ...atual.ganhas, ...novasGanhas } });
    }
    return { conquistas, liberadas: conquistas.filter((c) => c.liberada).length, total: conquistas.length };
  }

  /** Os números das metas, lidos dos dados da conta. */
  async medidas(organizationId: string, agora = new Date()): Promise<Medidas> {
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { timezone: true, sky: true, googleAdsConexao: { select: { id: true } } },
    });
    const fuso = fusoSeguro(org?.timezone);
    const registros = leSkyGuardada(org?.sky).registros;

    const [dias, respostas, maiorDia, ajustes, retornosAbertos, links, convites, membros, vendas, google, conversas, aguardando] =
      await Promise.all([
        this.diasDeUso(organizationId, fuso),
        this.prisma.$queryRaw<{ em15: bigint; em1: bigint }[]>`
          WITH entradas AS (
            SELECT c.lead_id, min(m.timestamp) AS entrada
            FROM conversations c JOIN messages m ON m.conversation_id = c.id
            WHERE c.organization_id = ${organizationId} AND m.direction = 'INBOUND'
            GROUP BY c.lead_id
          ),
          respostas AS (
            SELECT e.entrada,
              (SELECT min(m.timestamp) FROM conversations c JOIN messages m ON m.conversation_id = c.id
               WHERE c.lead_id = e.lead_id AND m.direction = 'OUTBOUND'
                 AND (m.outbound_status IS NULL OR m.outbound_status = 'SENT')
                 AND m.timestamp >= e.entrada) AS resposta
            FROM entradas e
          )
          SELECT count(*) FILTER (WHERE resposta - entrada <= interval '15 minutes') AS em15,
                 count(*) FILTER (WHERE resposta - entrada < interval '1 minute') AS em1
          FROM respostas WHERE resposta IS NOT NULL`,
        this.prisma.$queryRaw<{ n: bigint }[]>`
          SELECT count(DISTINCT m.conversation_id) AS n
          FROM messages m JOIN conversations c ON c.id = m.conversation_id
          WHERE c.organization_id = ${organizationId} AND m.direction = 'OUTBOUND'
            AND (m.outbound_status IS NULL OR m.outbound_status = 'SENT')
          GROUP BY (m.timestamp AT TIME ZONE 'UTC' AT TIME ZONE ${fuso})::date
          ORDER BY n DESC LIMIT 1`,
        this.prisma.auditLog.count({
          where: { organizationId, action: { in: ["AD_STATUS_CHANGED", "AD_BUDGET_CHANGED"] } },
        }),
        this.prisma.lead.count({ where: { organizationId, proximaAcaoEm: { not: null } } }),
        this.prisma.trackingLink.count({ where: { organizationId } }),
        this.prisma.auditLog.count({ where: { organizationId, action: "INVITE_CREATED", viaSuporte: false } }),
        this.prisma.membership.count({ where: { organizationId, user: { platformRole: null } } }),
        this.prisma.lead.count({ where: { organizationId, foraDasMetricas: false, wonAt: { not: null } } }),
        this.prisma.campaign.count({ where: { organizationId, platform: "GOOGLE" } }),
        this.prisma.conversation.count({ where: { organizationId } }),
        buscaCaixaDeEntrada(this.prisma, organizationId, { status: "awaiting", agora }).then((l) => l.length),
      ]);

    return {
      diasDeUso: dias.length,
      maiorSequencia: maiorSequencia(dias),
      usouEmDezembro: dias.some((d) => d.slice(5, 7) === "12") ? 1 : 0,
      googleAds: org?.googleAdsConexao || google > 0 ? 1 : 0,
      respondidosEm15Min: Number(respostas[0]?.em15 ?? 0),
      maiorDiaDeRespostas: Number(maiorDia[0]?.n ?? 0),
      ajustesDeCampanha: ajustes,
      // O contador começa na Fase 7; os retornos abertos de antes também valem.
      retornos: Math.max(registros.retornos ?? 0, retornosAbertos),
      filaZerada: conversas > 0 && aguardando === 0 ? 1 : 0,
      cardsDoMes: registros.cardsDoMes ?? 0,
      links,
      conversasPorVoz: registros.conversasPorVoz ?? 0,
      convites: convites > 0 || membros > 1 ? 1 : 0,
      vendas,
      respostaEmUmMinuto: Number(respostas[0]?.em1 ?? 0) > 0 ? 1 : 0,
    };
  }

  /**
   * Os dias em que a conta abriu o painel: os marcados desde a Fase 7 e, para
   * trás, os dias com login de alguém da conta (a auditoria já guardava).
   */
  async diasDeUso(organizationId: string, fuso: string): Promise<string[]> {
    const [marcados, logins] = await Promise.all([
      this.prisma.diaDeUso.findMany({ where: { organizationId }, select: { dia: true } }),
      this.prisma.$queryRaw<{ dia: string }[]>`
        SELECT DISTINCT to_char((created_at AT TIME ZONE 'UTC' AT TIME ZONE ${fuso})::date, 'YYYY-MM-DD') AS dia
        FROM audit_logs
        WHERE organization_id = ${organizationId} AND action = 'LOGIN_SUCCEEDED' AND via_suporte = false`,
    ]);
    return diasDistintos([...marcados.map((m) => m.dia.toISOString().slice(0, 10)), ...logins.map((l) => l.dia)]);
  }
}
