import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";

/** Depois de publicar, por quantas horas uma conversa vinda do Instagram conta para aquela publicação. */
export const JANELA_DA_PUBLICACAO_HORAS = 48;

const ehInstagram = (texto: string | null | undefined) => Boolean(texto && /insta|\big\b/i.test(texto));

export interface ConversaDoInstagram {
  em: Date;
}

/**
 * Liga cada publicação às conversas que chegaram pelo Instagram logo depois
 * dela. É uma aproximação e a tela diz isso: o link da bio e dos stories não
 * sabe qual post a pessoa viu, mas a conversa que chega nas horas seguintes a
 * uma publicação é o melhor sinal disponível. Cada conversa conta uma vez só,
 * para a publicação mais recente antes dela.
 */
export function conversasPorPublicacao(
  publicacoes: { mediaId: string; publicadoEm: Date }[],
  conversas: ConversaDoInstagram[],
): Map<string, number> {
  const ordenadas = [...publicacoes].sort((a, b) => b.publicadoEm.getTime() - a.publicadoEm.getTime());
  const contagem = new Map<string, number>(publicacoes.map((p) => [p.mediaId, 0]));
  const janela = JANELA_DA_PUBLICACAO_HORAS * 3_600_000;
  for (const conversa of conversas) {
    const dona = ordenadas.find((p) => p.publicadoEm <= conversa.em && conversa.em.getTime() - p.publicadoEm.getTime() <= janela);
    if (dona) contagem.set(dona.mediaId, (contagem.get(dona.mediaId) ?? 0) + 1);
  }
  return contagem;
}

@Injectable()
export class InstagramService {
  constructor(private readonly prisma: PrismaService) {}

  async resumo(organizationId: string, dias: number) {
    const desde = new Date(Date.now() - dias * 86_400_000);
    const [perfil, seguidores, midias, atribuicoes, conexao] = await Promise.all([
      this.prisma.instagramPerfil.findUnique({ where: { organizationId } }),
      this.prisma.instagramSeguidoresDia.findMany({
        where: { organizationId, dia: { gte: new Date(desde.toISOString().slice(0, 10)) } },
        orderBy: { dia: "asc" },
        select: { dia: true, seguidores: true },
      }),
      this.prisma.instagramMidia.findMany({
        where: { organizationId, publicadoEm: { gte: desde } },
        orderBy: { publicadoEm: "desc" },
      }),
      // Conversas cuja origem provada é o Instagram: o clique veio de um link
      // do Instagram (bio, stories) ou trouxe utm_source do Instagram.
      this.prisma.attribution.findMany({
        where: { organizationId, attributedAt: { gte: desde }, trackingClickId: { not: null } },
        select: {
          attributedAt: true,
          trackingClick: { select: { utmSource: true, trackingLink: { select: { defaultSource: true, name: true } } } },
        },
      }),
      this.prisma.metaConnection.findUnique({ where: { organizationId }, select: { paginaId: true, status: true } }),
    ]);

    const conversas = atribuicoes
      .filter((a) =>
        ehInstagram(a.trackingClick?.utmSource) ||
        ehInstagram(a.trackingClick?.trackingLink.defaultSource) ||
        ehInstagram(a.trackingClick?.trackingLink.name),
      )
      .map((a) => ({ em: a.attributedAt }));
    const porPublicacao = conversasPorPublicacao(midias, conversas);

    const soma = (campo: "visualizacoes" | "alcance" | "interacoes" | "salvamentos" | "compartilhamentos") =>
      midias.reduce((total, m) => total + (m[campo] ?? 0), 0);

    return {
      conectado: Boolean(conexao?.paginaId) && conexao?.status !== "DISCONNECTED",
      perfil: perfil
        ? {
            usuario: perfil.usuario,
            nome: perfil.nome,
            fotoUrl: perfil.fotoUrl,
            seguidores: perfil.seguidores,
            publicacoes: perfil.publicacoes,
            atualizadoEm: perfil.atualizadoEm,
            erro: perfil.erro,
          }
        : null,
      dias,
      totais: {
        publicacoes: midias.length,
        visualizacoes: soma("visualizacoes"),
        alcance: soma("alcance"),
        interacoes: soma("interacoes"),
        salvamentos: soma("salvamentos"),
        compartilhamentos: soma("compartilhamentos"),
        conversas: conversas.length,
        novosSeguidores: seguidores.length >= 2 ? seguidores[seguidores.length - 1].seguidores - seguidores[0].seguidores : null,
      },
      seguidores: seguidores.map((s) => ({ dia: s.dia.toISOString().slice(0, 10), seguidores: s.seguidores })),
      publicacoes: midias.map((m) => ({
        id: m.mediaId,
        formato: m.formato,
        legenda: m.legenda,
        link: m.link,
        capaUrl: m.capaUrl,
        publicadoEm: m.publicadoEm,
        curtidas: m.curtidas,
        comentarios: m.comentarios,
        visualizacoes: m.visualizacoes,
        alcance: m.alcance,
        salvamentos: m.salvamentos,
        compartilhamentos: m.compartilhamentos,
        interacoes: m.interacoes,
        tempoMedioMs: m.tempoMedioMs,
        conversas: porPublicacao.get(m.mediaId) ?? 0,
      })),
    };
  }
}
