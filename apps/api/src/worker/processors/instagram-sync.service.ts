import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../../common/prisma/prisma.service";
import { hojeLocal } from "../../common/tempo";
import { MetaGraphClient } from "../../integrations/meta/meta-graph-client";
import { MetaApiError } from "../../integrations/meta/meta-api-error";
import {
  capaDa,
  formatoDa,
  METRICAS_DA_MIDIA,
  METRICAS_DO_REELS,
  numerosDosInsights,
  PUBLICACOES_POR_LEITURA,
} from "../../integrations/meta/insights-do-instagram";

/**
 * Lê o Instagram comercial ligado à Página: o perfil, os seguidores do dia e
 * o desempenho das publicações recentes.
 *
 * Roda logo depois da leitura da Página, com o token dela. Falhar aqui nunca
 * derruba a Página: o motivo fica guardado no perfil para a tela explicar
 * (quase sempre é permissão faltando no token).
 */
@Injectable()
export class InstagramSyncService {
  private readonly logger = new Logger(InstagramSyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly metaGraphClient: MetaGraphClient,
  ) {}

  async sincroniza(organizationId: string, paginaId: string, tokenDaPagina: string): Promise<void> {
    try {
      const perfil = await this.metaGraphClient.getInstagramDaPagina(paginaId, tokenDaPagina);
      if (!perfil) {
        await this.prisma.instagramPerfil.updateMany({
          where: { organizationId },
          data: { erro: "A Página escolhida não tem um Instagram comercial ligado a ela." },
        });
        return;
      }

      await this.prisma.instagramPerfil.upsert({
        where: { organizationId },
        create: {
          organizationId,
          igId: perfil.id,
          usuario: perfil.username ?? null,
          nome: perfil.name ?? null,
          fotoUrl: perfil.profile_picture_url ?? null,
          seguidores: perfil.followers_count ?? null,
          publicacoes: perfil.media_count ?? null,
          atualizadoEm: new Date(),
        },
        update: {
          igId: perfil.id,
          usuario: perfil.username ?? null,
          nome: perfil.name ?? null,
          fotoUrl: perfil.profile_picture_url ?? null,
          seguidores: perfil.followers_count ?? null,
          publicacoes: perfil.media_count ?? null,
          atualizadoEm: new Date(),
          erro: null,
        },
      });

      // Um retrato por dia: a Meta só diz quantos seguidores há agora, então
      // a curva nasce no dia em que a leitura começou.
      if (typeof perfil.followers_count === "number") {
        const dia = new Date(`${hojeLocal()}T00:00:00.000Z`);
        await this.prisma.instagramSeguidoresDia.upsert({
          where: { organizationId_dia: { organizationId, dia } },
          create: { organizationId, dia, seguidores: perfil.followers_count },
          update: { seguidores: perfil.followers_count },
        });
      }

      const midias = await this.metaGraphClient.getMidiasDoInstagram(perfil.id, tokenDaPagina, PUBLICACOES_POR_LEITURA);
      for (const midia of midias) {
        const formato = formatoDa(midia);
        const numeros = numerosDosInsights(await this.leInsights(midia.id, tokenDaPagina, formato === "REELS"));
        const dados = {
          formato,
          tipo: midia.media_type,
          legenda: midia.caption?.slice(0, 2000) ?? null,
          link: midia.permalink ?? null,
          capaUrl: capaDa(midia),
          publicadoEm: new Date(midia.timestamp),
          curtidas: midia.like_count ?? null,
          comentarios: midia.comments_count ?? null,
          ...numeros,
          atualizadoEm: new Date(),
        };
        await this.prisma.instagramMidia.upsert({
          where: { organizationId_mediaId: { organizationId, mediaId: midia.id } },
          create: { organizationId, mediaId: midia.id, ...dados },
          update: dados,
        });
      }
    } catch (erro) {
      const texto =
        erro instanceof MetaApiError
          ? "A Meta recusou a leitura do Instagram. Gere um token novo com as permissões instagram_basic e instagram_manage_insights."
          : "Não foi possível ler o Instagram agora. A próxima rodada tenta de novo.";
      await this.prisma.instagramPerfil.updateMany({ where: { organizationId }, data: { erro: texto } });
      this.logger.warn(
        JSON.stringify({ event: "instagram_sync_falhou", organizationId, erro: (erro as Error).message?.slice(0, 300) }),
      );
    }
  }

  /**
   * Todas as métricas numa chamada; se a Meta recusar alguma (ela aposenta
   * nomes sem aviso, e post antigo às vezes não tem todas), pede uma a uma e
   * fica com as que vierem.
   */
  private async leInsights(mediaId: string, token: string, reels: boolean) {
    const metricas = [...METRICAS_DA_MIDIA, ...(reels ? METRICAS_DO_REELS : [])];
    try {
      return await this.metaGraphClient.getInsightsDaMidia(mediaId, token, metricas);
    } catch (erro) {
      if (!(erro instanceof MetaApiError)) throw erro;
      const partes = await Promise.all(
        metricas.map((m) => this.metaGraphClient.getInsightsDaMidia(mediaId, token, [m]).catch(() => [])),
      );
      return partes.flat();
    }
  }
}
