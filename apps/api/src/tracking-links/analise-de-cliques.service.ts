import { Janela } from "../common/janela-da-consulta";
import { fimDoDia, inicioDoDia } from "../common/tempo";
import { HttpStatus, Injectable } from "@nestjs/common";
import { LeadStatus } from "@prisma/client";
import { PrismaService } from "../common/prisma/prisma.service";
import { AppException } from "../common/exceptions/app-exception";
import { enderecoPublico } from "../common/configuracao/ambiente";
import { TipoDeClique, aparelhoDe, aplicativoDe, classificaCliques, sistemaDe } from "./classifica-clique";

function hostDe(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** Um teto para a consulta não crescer sem limite num link muito usado. */
const MAXIMO_DE_CLIQUES = 20_000;

/** O fuso em que o dono do negócio lê "que horas as pessoas clicam". */
const FUSO = "America/Fortaleza";

const QUALIFICADO: LeadStatus[] = ["QUALIFIED", "MEETING_SCHEDULED", "WON"];
const REUNIAO: LeadStatus[] = ["MEETING_SCHEDULED", "WON"];

/** A partir de quantos cliques de gente sem nenhuma conversa o link merece um alerta. */
export const CLIQUES_PARA_ALERTA = 5;

export interface Funil {
  cliques: number;
  conversas: number;
  qualificados: number;
  reunioes: number;
  contratos: number;
}

const diaNoFuso = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const horaNoFuso = new Intl.DateTimeFormat("en-US", { timeZone: FUSO, hour: "numeric", hourCycle: "h23" });

function contaPor<T>(itens: T[], chave: (item: T) => string): { nome: string; total: number }[] {
  const mapa = new Map<string, number>();
  for (const item of itens) mapa.set(chave(item), (mapa.get(chave(item)) ?? 0) + 1);
  return [...mapa.entries()].map(([nome, total]) => ({ nome, total })).sort((a, b) => b.total - a.total);
}

/** "Fortaleza, CE"; fora do Brasil, com o país. */
export function localDe(c: { cidade: string | null; estado: string | null; pais: string | null }): string | null {
  if (!c.cidade && !c.pais) return null;
  const partes = [c.cidade, c.estado && c.estado !== c.cidade ? c.estado : null].filter(Boolean);
  if (c.pais && c.pais !== "BR") partes.push(c.pais);
  return partes.length ? partes.join(", ") : c.pais;
}

/** Cliques do Brasil por estado (sigla), para o mapa. Fora do Brasil ou sem estado não entra. */
export function estadosDe(cliques: { estado: string | null; pais: string | null }[]): { uf: string; total: number }[] {
  const doBrasil = cliques.filter((c) => (c.pais === "BR" || !c.pais) && c.estado && /^[A-Za-z]{2}$/.test(c.estado));
  return contaPor(doBrasil, (c) => c.estado!.toUpperCase()).map(({ nome, total }) => ({ uf: nome, total }));
}

/** A etapa mais avançada a que um lugar chegou, para a cor no mapa. */
export type EtapaDoLugar = "clique" | "conversa" | "qualificado" | "agendamento" | "venda";

export function etapaDoFunil(f: Funil): EtapaDoLugar {
  if (f.contratos > 0) return "venda";
  if (f.reunioes > 0) return "agendamento";
  if (f.qualificados > 0) return "qualificado";
  if (f.conversas > 0) return "conversa";
  return "clique";
}

@Injectable()
export class AnaliseDeCliquesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Os cliques do período, já classificados, com o lead que cada um trouxe. */
  private async cliques(organizationId: string, janela: Janela, trackingLinkId?: string) {
    const linhas = await this.prisma.trackingClick.findMany({
      where: {
        organizationId,
        clickedAt: { gte: inicioDoDia(janela.de), lte: fimDoDia(janela.ate) },
        ...(trackingLinkId ? { trackingLinkId } : {}),
      },
      select: {
        id: true,
        trackingLinkId: true,
        clickedAt: true,
        userAgent: true,
        referrer: true,
        utmSource: true,
        utmMedium: true,
        utmCampaign: true,
        utmContent: true,
        utmTerm: true,
        gclid: true,
        fbclid: true,
        cidade: true,
        estado: true,
        pais: true,
        attribution: {
          select: {
            lead: {
              select: {
                id: true,
                status: true,
                name: true,
                foraDasMetricas: true,
                // Venda é venda confirmada, a mesma regra da camada de métricas.
                sales: {
                  where: { status: "CONFIRMED", needsReview: false, deletedAt: null },
                  select: { id: true },
                  take: 1,
                },
              },
            },
          },
        },
      },
      orderBy: { clickedAt: "asc" },
      take: MAXIMO_DE_CLIQUES,
    });
    return classificaCliques(linhas, (clique) => Boolean(clique.attribution?.lead));
  }

  private funilDe(
    cliques: {
      tipo: TipoDeClique;
      attribution: { lead: { status: LeadStatus; foraDasMetricas: boolean; sales: { id: string }[] } | null } | null;
    }[],
  ): Funil {
    // Quem está fora das métricas (não é lead) não entra no funil do link.
    const leads = cliques.flatMap((c) =>
      c.attribution?.lead && !c.attribution.lead.foraDasMetricas ? [c.attribution.lead] : [],
    );
    return {
      // Só gente: robô e clique repetido não entram, mas o lead entra sempre,
      // porque quem mandou mensagem é gente por definição.
      cliques: cliques.filter((c) => c.tipo === "real").length,
      conversas: leads.length,
      qualificados: leads.filter((l) => QUALIFICADO.includes(l.status)).length,
      reunioes: leads.filter((l) => REUNIAO.includes(l.status)).length,
      contratos: leads.filter((l) => l.sales.length > 0).length,
    };
  }

  /** O funil de cada link, do clique ao contrato, e quais merecem atenção. */
  async funilPorLink(organizationId: string, janela: Janela) {
    const dias = janela.dias;
    const [links, cliques] = await Promise.all([
      this.prisma.trackingLink.findMany({
        where: { organizationId, deletedAt: null },
        select: { id: true, name: true, code: true, defaultSource: true },
        orderBy: { createdAt: "desc" },
      }),
      this.cliques(organizationId, janela),
    ]);

    const itens = links.map((link) => {
      const doLink = cliques.filter((c) => c.trackingLinkId === link.id);
      const funil = this.funilDe(doLink);
      return {
        id: link.id,
        nome: link.name,
        origem: link.defaultSource,
        ...funil,
        robos: doLink.filter((c) => c.tipo === "robo").length,
        repetidos: doLink.filter((c) => c.tipo === "repetido").length,
        alerta: funil.cliques >= CLIQUES_PARA_ALERTA && funil.conversas === 0,
      };
    });

    const total = itens.reduce<Funil>(
      (soma, item) => ({
        cliques: soma.cliques + item.cliques,
        conversas: soma.conversas + item.conversas,
        qualificados: soma.qualificados + item.qualificados,
        reunioes: soma.reunioes + item.reunioes,
        contratos: soma.contratos + item.contratos,
      }),
      { cliques: 0, conversas: 0, qualificados: 0, reunioes: 0, contratos: 0 },
    );

    // De onde clicaram, somando todos os links: só gente, só com cidade conhecida.
    const reais = cliques.filter((c) => c.tipo === "real");
    const comLocal = reais.filter((c) => c.cidade || c.pais);

    // Cada lugar com o próprio funil: o mapa pinta pela etapa mais avançada,
    // como um território conquistado rua por rua.
    const locais = contaPor(comLocal, (c) => localDe(c) ?? "Desconhecido")
      .slice(0, 20)
      .map(({ nome, total }) => {
        const funil = this.funilDe(comLocal.filter((c) => (localDe(c) ?? "Desconhecido") === nome));
        return { nome, total, ...funil, etapa: etapaDoFunil(funil) };
      });
    const estados = estadosDe(comLocal).map(({ uf, total }) => {
      const funil = this.funilDe(
        comLocal.filter((c) => c.estado?.toUpperCase() === uf && (c.pais === "BR" || !c.pais)),
      );
      return { uf, total, etapa: etapaDoFunil(funil) };
    });

    return {
      dias,
      total,
      locais,
      estados,
      semLocal: reais.length - comLocal.length,
      robos: itens.reduce((s, i) => s + i.robos, 0),
      repetidos: itens.reduce((s, i) => s + i.repetidos, 0),
      links: itens,
    };
  }

  /** Tudo sobre um link: quando clicam, de onde, e quem virou conversa. */
  async analiseDoLink(organizationId: string, id: string, janela: Janela) {
    const dias = janela.dias;
    const link = await this.prisma.trackingLink.findFirst({
      where: { id, organizationId, deletedAt: null },
      select: { id: true, name: true, code: true, destinationUrl: true, defaultSource: true, createdAt: true },
    });
    if (!link) throw new AppException("NOT_FOUND", "Link não encontrado.", HttpStatus.NOT_FOUND);

    const cliques = await this.cliques(organizationId, janela, id);
    const reais = cliques.filter((c) => c.tipo === "real");

    // Um ponto por dia do período, inclusive os dias sem clique: um gráfico
    // que pula os dias vazios mente sobre o ritmo.
    const porDia = new Map<string, { reais: number; robos: number; repetidos: number }>();
    for (let i = 0; i < dias; i++) {
      const meioDia = new Date(`${janela.de}T12:00:00.000Z`);
      meioDia.setUTCDate(meioDia.getUTCDate() + i);
      porDia.set(meioDia.toISOString().slice(0, 10), { reais: 0, robos: 0, repetidos: 0 });
    }
    const porHora = Array.from({ length: 24 }, () => 0);
    for (const clique of cliques) {
      const dia = porDia.get(diaNoFuso.format(clique.clickedAt));
      if (dia) dia[clique.tipo === "real" ? "reais" : clique.tipo === "robo" ? "robos" : "repetidos"] += 1;
      if (clique.tipo === "real") porHora[Number(horaNoFuso.format(clique.clickedAt)) % 24] += 1;
    }

    return {
      link: { ...link, publicUrl: `${enderecoPublico()}/r/${link.code}` },
      dias,
      funil: this.funilDe(cliques),
      robos: cliques.length - reais.length - cliques.filter((c) => c.tipo === "repetido").length,
      repetidos: cliques.filter((c) => c.tipo === "repetido").length,
      porDia: [...porDia.entries()].map(([dia, valores]) => ({ dia, ...valores })),
      porHora,
      aparelhos: contaPor(reais, (c) => aparelhoDe(c.userAgent)),
      aplicativos: contaPor(reais, (c) => aplicativoDe(c.userAgent)),
      // Só os cliques com cidade conhecida: os anteriores à localização e os
      // que o serviço não achou ficam fora, e a tela diz quantos.
      locais: contaPor(
        reais.filter((c) => c.cidade || c.pais),
        (c) => localDe(c) ?? "Desconhecido",
      ),
      semLocal: reais.filter((c) => !c.cidade && !c.pais).length,
      estados: estadosDe(reais),
      recentes: [...cliques]
        .reverse()
        .slice(0, 30)
        .map((c) => ({
          id: c.id,
          quando: c.clickedAt,
          tipo: c.tipo,
          aparelho: aparelhoDe(c.userAgent),
          aplicativo: c.tipo === "robo" ? "Robô ou prévia de link" : aplicativoDe(c.userAgent),
          sistema: sistemaDe(c.userAgent),
          origem: c.utmSource ?? null,
          meio: c.utmMedium ?? null,
          campanha: c.utmCampaign ?? null,
          conteudo: c.utmContent ?? null,
          termo: c.utmTerm ?? null,
          veioDeAnuncio: c.gclid ? "Google Ads" : c.fbclid ? "Meta" : null,
          site: hostDe(c.referrer),
          local: localDe(c),
          lead: c.attribution?.lead ? { id: c.attribution.lead.id, nome: c.attribution.lead.name } : null,
        })),
    };
  }
}
