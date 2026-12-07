import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, UseGuards } from "@nestjs/common";
import { Type } from "class-transformer";
import { ArrayMaxSize, IsArray, IsBoolean, IsInt, IsOptional, IsString, MaxLength, ValidateNested } from "class-validator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { PlatformAdminGuard } from "../common/guards/platform-admin.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Requer } from "../common/permissoes/requer.decorator";
import { AuthenticatedUser } from "../auth/jwt-payload.interface";
import { AuditoriaService, autorDe } from "../auditoria/auditoria.service";
import { AvisosService, MAX_DESTINATARIOS } from "./avisos.service";

class DestinatarioDto {
  @IsString()
  @MaxLength(80)
  nome!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  email?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  whatsapp?: string | null;

  @IsArray()
  @IsString({ each: true })
  eventos!: string[];

  @IsOptional()
  @IsInt()
  esperaMinutos?: number;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}

export class SalvaAvisosDto {
  @IsArray()
  @ArrayMaxSize(MAX_DESTINATARIOS)
  @ValidateNested({ each: true })
  @Type(() => DestinatarioDto)
  destinatarios!: DestinatarioDto[];
}

/** Ajustes → Notificações → Avisos fora do painel. */
@Controller("avisos")
@UseGuards(JwtAuthGuard)
export class AvisosController {
  constructor(
    private readonly avisos: AvisosService,
    private readonly auditoria: AuditoriaService,
  ) {}

  @Requer("settings.read")
  @Get()
  situacao(@CurrentUser() user: AuthenticatedUser) {
    return this.avisos.situacao(user.organizationId);
  }

  @Requer("settings.manage")
  @Put()
  async salva(@CurrentUser() user: AuthenticatedUser, @Body() dto: SalvaAvisosDto) {
    const depois = await this.avisos.salva(user.organizationId, dto.destinatarios);
    await this.auditoria.registra(autorDe(user), {
      acao: "ORGANIZATION_UPDATED",
      entidade: "Organization",
      entidadeId: user.organizationId,
      depois: { avisos: depois.destinatarios.map((d) => ({ nome: d.nome, email: Boolean(d.email), whatsapp: Boolean(d.whatsapp), eventos: d.eventos })) },
    });
    return depois;
  }

  @Requer("settings.manage")
  @Post(":id/teste")
  testa(@CurrentUser() user: AuthenticatedUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.avisos.testa(user.organizationId, id);
  }
}

class NumeroDosAvisosDto {
  @IsOptional()
  @IsString()
  organizationId?: string | null;
}

class LiberacaoDto {
  @IsString()
  @MaxLength(60)
  organizationId!: string;

  @IsBoolean()
  liberado!: boolean;
}

class TesteDoNumeroDto {
  @IsString()
  @MaxLength(30)
  telefone!: string;
}

/** Admin → Número dos avisos: qual WhatsApp conectado envia os avisos de todos os clientes. */
@Controller("admin/avisos")
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
export class AdminAvisosController {
  constructor(
    private readonly avisos: AvisosService,
    private readonly auditoria: AuditoriaService,
  ) {}

  @Get()
  numero() {
    return this.avisos.numeroDosAvisos();
  }

  @Put()
  define(@Body() dto: NumeroDosAvisosDto) {
    return this.avisos.defineNumeroDosAvisos(dto.organizationId || null);
  }

  @Put("liberacao")
  async libera(@CurrentUser() user: AuthenticatedUser, @Body() dto: LiberacaoDto) {
    const resultado = await this.avisos.liberaWhatsapp(dto.organizationId, dto.liberado);
    await this.auditoria.registra(autorDe(user), {
      acao: "ORGANIZATION_UPDATED",
      entidade: "Organization",
      entidadeId: dto.organizationId,
      depois: { avisosWhatsappLiberado: dto.liberado },
    });
    return resultado;
  }

  @Post("teste")
  testa(@Body() dto: TesteDoNumeroDto) {
    return this.avisos.testaNumeroDosAvisos(dto.telefone);
  }
}
