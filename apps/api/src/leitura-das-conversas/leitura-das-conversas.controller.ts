import { Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Requer } from "../common/permissoes/requer.decorator";
import { AuthenticatedUser } from "../auth/jwt-payload.interface";
import { LeituraDasConversasService } from "./leitura-das-conversas.service";

@Controller()
@UseGuards(JwtAuthGuard)
export class LeituraDasConversasController {
  constructor(private readonly leitura: LeituraDasConversasService) {}

  /** Ao abrir a conversa: lê de novo só se chegou mensagem depois da última leitura. */
  @Requer("lead.read")
  @Post("leads/:id/leitura")
  @HttpCode(HttpStatus.OK)
  leUma(@CurrentUser() user: AuthenticatedUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.leitura.leUma(user.organizationId, id);
  }

  @Requer("lead.read")
  @Get("ia/leitura-das-conversas")
  async pendentes(@CurrentUser() user: AuthenticatedUser) {
    return { pendentes: await this.leitura.quantasPendentes(user.organizationId) };
  }

  @Requer("lead.manage")
  @Post("ia/leitura-das-conversas")
  @HttpCode(HttpStatus.OK)
  leAgora(@CurrentUser() user: AuthenticatedUser) {
    return this.leitura.leAsPendentes(user.organizationId);
  }
}
