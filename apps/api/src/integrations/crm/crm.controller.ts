import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Post, Put, UseGuards } from "@nestjs/common";
import { IsArray, IsBoolean, IsOptional, IsString, MaxLength } from "class-validator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Requer } from "../../common/permissoes/requer.decorator";
import { AuthenticatedUser } from "../../auth/jwt-payload.interface";
import { WebhookDoCrmService } from "../../notifications/webhook-do-crm.service";
import { AuditoriaService, autorDe } from "../../auditoria/auditoria.service";

export class WebhookDoCrmDto {
  @IsString()
  @MaxLength(500)
  url!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  eventos?: string[];

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;

  @IsOptional()
  @IsBoolean()
  novoSegredo?: boolean;
}

/** Ajustes → Conexões → CRM: o endereço que recebe os contatos. */
@Controller("integrations/crm")
@UseGuards(JwtAuthGuard)
export class CrmController {
  constructor(
    private readonly webhook: WebhookDoCrmService,
    private readonly auditoria: AuditoriaService,
  ) {}

  @Requer("integration.read")
  @Get()
  situacao(@CurrentUser() user: AuthenticatedUser) {
    return this.webhook.situacao(user.organizationId);
  }

  @Requer("integration.manage")
  @Put()
  async salva(@CurrentUser() user: AuthenticatedUser, @Body() dto: WebhookDoCrmDto) {
    const antes = await this.webhook.situacao(user.organizationId);
    const depois = await this.webhook.salva(user.organizationId, dto);
    await this.auditoria.registra(autorDe(user), {
      acao: "INTEGRATION_UPDATED",
      entidade: "Organization",
      entidadeId: user.organizationId,
      antes: { integracao: "CRM", url: antes.url, eventos: antes.eventos, ativo: antes.ativo },
      depois: { integracao: "CRM", url: depois.url, eventos: depois.eventos, ativo: depois.ativo, segredoNovo: Boolean(depois.segredo) },
    });
    return depois;
  }

  @Requer("integration.manage")
  @Post("teste")
  @HttpCode(HttpStatus.OK)
  testa(@CurrentUser() user: AuthenticatedUser) {
    return this.webhook.testa(user.organizationId);
  }

  @Requer("integration.manage")
  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: AuthenticatedUser) {
    const antes = await this.webhook.situacao(user.organizationId);
    await this.webhook.remove(user.organizationId);
    if (antes.configurado) {
      await this.auditoria.registra(autorDe(user), {
        acao: "INTEGRATION_UPDATED",
        entidade: "Organization",
        entidadeId: user.organizationId,
        antes: { integracao: "CRM", url: antes.url },
        depois: { integracao: "CRM", url: null },
      });
    }
  }
}
