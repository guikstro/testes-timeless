import { Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../../../common/guards/jwt-auth.guard";
import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { Requer } from "../../../common/permissoes/requer.decorator";
import { AuthenticatedUser } from "../../../auth/jwt-payload.interface";
import { ControleDoGoogleAdsService } from "./controle-do-google-ads.service";

/** Pausar e ativar campanha do Google Ads. Só gestor e administrador (`ad.manage`). */
@Controller("controle-do-google-ads")
@UseGuards(JwtAuthGuard)
export class ControleDoGoogleAdsController {
  constructor(private readonly controle: ControleDoGoogleAdsService) {}

  @Requer("ad.read")
  @Get("disponivel")
  disponivel() {
    return this.controle.disponivel();
  }

  @Requer("ad.manage")
  @Post("campanhas/:externalId/pausar")
  pausar(@CurrentUser() user: AuthenticatedUser, @Param("externalId") externalId: string) {
    return this.controle.mudarStatus(user, externalId, "PAUSED");
  }

  @Requer("ad.manage")
  @Post("campanhas/:externalId/ativar")
  ativar(@CurrentUser() user: AuthenticatedUser, @Param("externalId") externalId: string) {
    return this.controle.mudarStatus(user, externalId, "ACTIVE");
  }
}
