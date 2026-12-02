import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Requer } from "../../common/permissoes/requer.decorator";
import { AuthenticatedUser } from "../../auth/jwt-payload.interface";
import { InstagramService } from "./instagram.service";

@Controller("integrations/instagram")
@UseGuards(JwtAuthGuard)
export class InstagramController {
  constructor(private readonly instagram: InstagramService) {}

  @Requer("adaccount.read")
  @Get()
  resumo(@CurrentUser() user: AuthenticatedUser, @Query("days") days?: string) {
    const dias = [7, 30, 90].includes(Number(days)) ? Number(days) : 30;
    return this.instagram.resumo(user.organizationId, dias);
  }
}
