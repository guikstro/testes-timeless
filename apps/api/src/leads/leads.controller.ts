import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Requer } from "../common/permissoes/requer.decorator";
import { AuthenticatedUser } from "../auth/jwt-payload.interface";
import { ListLeadsDto } from "./dto/list-leads.dto";
import { LeadsService } from "./leads.service";
import { UpdateLeadDto } from "./dto/update-lead.dto";
import { SendMessageDto } from "./dto/send-message.dto";
import { RetornoDto } from "./dto/retorno.dto";

@Controller("leads")
@UseGuards(JwtAuthGuard)
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Requer("lead.read")
  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: ListLeadsDto) {
    return this.leadsService.list(user.organizationId, query, user.userId);
  }

  /**
   * Quem pode ser responsável por um lead: as pessoas da organização. Rota
   * própria porque a lista da equipe pede outra permissão, e quem vende
   * precisa escolher de quem é o lead sem poder ver a gestão da equipe.
   *
   * Antes de `:id`, senão "responsaveis" seria lido como um id.
   */
  @Requer("lead.read")
  @Get("responsaveis")
  responsaveis(@CurrentUser() user: AuthenticatedUser) {
    return this.leadsService.responsaveis(user.organizationId);
  }

  @Requer("lead.read")
  @Get(":id")
  findOne(@CurrentUser() user: AuthenticatedUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.leadsService.findOne(user.organizationId, id);
  }

  @Requer("lead.manage")
  @Patch(":id")
  update(@CurrentUser() user: AuthenticatedUser, @Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateLeadDto) {
    return this.leadsService.update(user.organizationId, id, user.userId, dto, user.impersonating);
  }

  /**
   * Lembrete de retomar o contato no começo do expediente: amanhã, em dois
   * dias ou em uma semana. Só avisa a equipe; nada é enviado ao contato.
   */
  @Requer("lead.manage")
  @Post(":id/retorno")
  retorno(@CurrentUser() user: AuthenticatedUser, @Param("id", ParseUUIDPipe) id: string, @Body() dto: RetornoDto) {
    return this.leadsService.marcaRetorno(user.organizationId, id, dto.prazo);
  }

  @Requer("conversation.reply")
  @Post(":id/messages")
  sendMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.leadsService.sendMessage(user.organizationId, id, dto, user.userId, user.impersonating);
  }
}
