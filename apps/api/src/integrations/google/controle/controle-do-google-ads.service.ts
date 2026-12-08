import { HttpStatus, Injectable } from "@nestjs/common";
import { PrismaService } from "../../../common/prisma/prisma.service";
import { AppException } from "../../../common/exceptions/app-exception";
import { AuthenticatedUser } from "../../../auth/jwt-payload.interface";
import { AuditoriaService, autorDe } from "../../../auditoria/auditoria.service";
import { exige } from "../../../common/permissoes/capacidades";
import { planejaMudancaDeStatus } from "../../meta/controle-de-anuncios";
import { StatusNoPainel, statusParaOGoogle, textoDaRecusa } from "./controle-do-google-ads";
import { GoogleAdsApiClient, GoogleAdsApiError } from "./google-ads-api.client";

/**
 * Pausar e ativar campanha do Google Ads.
 *
 * As mesmas travas do controle da Meta: papel (`ad.manage`), escopo na própria
 * consulta, rastro no histórico de mudanças antes da chamada e auditoria só do
 * que o Google aceitou. Os números continuam chegando pelo script; esta classe
 * só escreve o status.
 */
@Injectable()
export class ControleDoGoogleAdsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly google: GoogleAdsApiClient,
    private readonly auditoria: AuditoriaService,
  ) {}

  /** Se o servidor tem o acesso configurado. A tela só mostra o botão quando tem. */
  disponivel(): { disponivel: boolean } {
    return { disponivel: this.google.configuracao() !== null };
  }

  async mudarStatus(user: AuthenticatedUser, externalId: string, desejado: StatusNoPainel) {
    exige(user, "ad.manage");

    if (!this.google.configuracao()) {
      throw new AppException(
        "GOOGLE_ADS_DESLIGADO",
        "O controle do Google Ads ainda não está ligado no servidor.",
        HttpStatus.CONFLICT,
      );
    }

    // Escopo na consulta: um id de campanha de outro cliente não é encontrado.
    const campanha = await this.prisma.campaign.findFirst({
      where: { externalId, organizationId: user.organizationId, platform: "GOOGLE" },
      select: { id: true, name: true, status: true },
    });
    if (!campanha) {
      throw new AppException("NAO_ENCONTRADO", "Essa campanha não foi encontrada nesta conta.", HttpStatus.NOT_FOUND);
    }

    const conexao = await this.prisma.googleAdsConexao.findUnique({
      where: { organizationId: user.organizationId },
      select: { customerId: true },
    });
    if (!conexao?.customerId) {
      throw new AppException(
        "NOT_CONNECTED",
        "A conta do Google Ads ainda não mandou dados pelo script, então não se sabe qual conta alterar.",
        HttpStatus.CONFLICT,
      );
    }

    const plano = planejaMudancaDeStatus(campanha.status, desejado);
    if (!plano.precisaEscrever) return { alterado: false, status: campanha.status };

    const acao = desejado === "PAUSED" ? "PAUSAR" : "ATIVAR";
    const registro = await this.prisma.mudancaNoAnuncio.create({
      data: {
        organizationId: user.organizationId,
        userId: user.userId,
        nivel: "CAMPANHA",
        externalId,
        nome: campanha.name,
        acao,
        de: plano.de,
        para: plano.para,
      },
    });

    try {
      await this.google.mudarStatusDaCampanha(conexao.customerId, externalId, statusParaOGoogle(desejado));
    } catch (erro) {
      const motivo = erro instanceof GoogleAdsApiError ? erro.motivo : "OUTRO";
      const detalhe = erro instanceof Error ? erro.message : String(erro);
      await this.prisma.mudancaNoAnuncio.update({
        where: { id: registro.id },
        data: { erro: `${motivo}: ${detalhe}`.slice(0, 500) },
      });
      throw new AppException(
        motivo === "CONTA_NAO_VINCULADA" ? "GOOGLE_CONTA_NAO_VINCULADA" : "GOOGLE_RECUSOU",
        textoDaRecusa(motivo, conexao.customerId, detalhe),
        motivo === "CONTA_NAO_VINCULADA" ? HttpStatus.FORBIDDEN : HttpStatus.BAD_GATEWAY,
      );
    }

    await this.prisma.mudancaNoAnuncio.update({ where: { id: registro.id }, data: { aplicadoEm: new Date() } });
    // A próxima rodada do script confirma; até lá a tela já mostra o novo status.
    await this.prisma.campaign.update({ where: { id: campanha.id }, data: { status: desejado } });
    await this.auditoria.registra(autorDe(user), {
      acao: "AD_STATUS_CHANGED",
      entidade: "Campanha do Google Ads",
      entidadeId: externalId,
      antes: { nome: campanha.name, valor: plano.de },
      depois: { nome: campanha.name, valor: plano.para },
    });

    return { alterado: true, status: desejado };
  }
}
