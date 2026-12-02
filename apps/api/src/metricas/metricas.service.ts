import { Injectable } from "@nestjs/common";
import { AdPlatform } from "@prisma/client";
import { PrismaService } from "../common/prisma/prisma.service";
import { classificaCliques } from "../tracking-links/classifica-clique";
import { calculaMetricas, Metricas, plataformaDoClique } from "./calculo";
import { diasDoGasto, instantesDo, Periodo } from "./periodo";

/**
 * Lê do banco só o que a camada de métricas precisa e entrega a conta para
 * `calculaMetricas`. Nenhuma regra de negócio mora aqui: só as consultas.
 */
@Injectable()
export class MetricasService {
  constructor(private readonly prisma: PrismaService) {}

  async doPeriodo(organizationId: string, periodo: Periodo, plataforma: AdPlatform | null = null): Promise<Metricas & { periodo: Periodo }> {
    const limites = instantesDo(periodo);
    const naJanela = { gte: limites.inicio, lte: limites.fim };
    const dias = diasDoGasto(periodo);

    const [leads, cliques, gastos] = await Promise.all([
      this.prisma.lead.findMany({
        where: { organizationId, firstContactAt: naJanela },
        select: {
          id: true,
          origem: true,
          foraDasMetricas: true,
          firstContactAt: true,
          meetingScheduledAt: true,
          attribution: {
            select: {
              method: true,
              trackingClickId: true,
              trackingClick: { select: { gclid: true, fbclid: true, ctwaClid: true, utmSource: true } },
            },
          },
        },
      }),
      this.prisma.trackingClick.findMany({
        where: { organizationId, clickedAt: naJanela },
        select: { trackingLinkId: true, userAgent: true, clickedAt: true, attribution: { select: { id: true } } },
        orderBy: { clickedAt: "asc" },
      }),
      this.prisma.adSpend.findMany({
        where: { campaign: { organizationId }, date: { gte: dias.de, lte: dias.ate } },
        select: { spendCents: true, cliques: true, conversasIniciadas: true, campaign: { select: { platform: true } } },
      }),
    ]);

    // Vendas: as do período, e as de qualquer data dos contatos do período
    // (é o que diz se um contato novo já virou cliente).
    const vendas = await this.prisma.sale.findMany({
      where: {
        organizationId,
        deletedAt: null,
        status: { in: ["CONFIRMED", "POSSIBLE", "PROBABLE"] },
        OR: [
          { leadId: { in: leads.map((l) => l.id) } },
          { occurredAt: naJanela },
          { confirmedAt: naJanela },
          { createdAt: naJanela },
        ],
      },
      select: {
        leadId: true,
        status: true,
        amountCents: true,
        occurredAt: true,
        confirmedAt: true,
        createdAt: true,
        needsReview: true,
        lead: { select: { foraDasMetricas: true } },
      },
    });

    const metricas = calculaMetricas({
      limites,
      plataforma,
      contatos: leads.map((l) => ({
        id: l.id,
        origem: l.origem,
        foraDasMetricas: l.foraDasMetricas,
        firstContactAt: l.firstContactAt,
        meetingScheduledAt: l.meetingScheduledAt,
        veioDeClique: Boolean(l.attribution?.trackingClickId),
        plataformaDoAnuncio:
          l.origem === "ANUNCIO"
            ? plataformaDoClique({
                anuncioDaMeta: l.attribution?.method === "CTWA_REFERRAL",
                clique: l.attribution?.trackingClick ?? null,
              })
            : null,
      })),
      vendas: vendas.map((v) => ({
        leadId: v.leadId,
        leadForaDasMetricas: v.lead?.foraDasMetricas ?? false,
        // Confirmada mas marcada para revisão ainda não conta como venda.
        status: v.status === "CONFIRMED" && v.needsReview ? ("PROBABLE" as const) : v.status,
        amountCents: v.amountCents,
        occurredAt: v.occurredAt,
        confirmedAt: v.confirmedAt,
        createdAt: v.createdAt,
      })),
      gastos: gastos.map((g) => ({
        plataforma: g.campaign.platform,
        spendCents: g.spendCents,
        cliques: g.cliques,
        conversasIniciadas: g.conversasIniciadas,
      })),
      cliquesNoLink: classificaCliques(cliques, (c) => c.attribution !== null).map((c) => ({ real: c.tipo === "real" })),
    });

    return { periodo, ...metricas };
  }
}
