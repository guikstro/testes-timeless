import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Requer } from "../common/permissoes/requer.decorator";
import { AuthenticatedUser } from "../auth/jwt-payload.interface";
import { AcompanhamentoService, SITUACOES, TIPOS, TRILHAS, Situacao, TipoDoRegistro, Trilha } from "./acompanhamento.service";

class RegistroDto {
  @IsIn(TRILHAS)
  trilha!: Trilha;

  @IsIn(TIPOS)
  tipo!: TipoDoRegistro;

  @IsOptional()
  @IsString()
  @MaxLength(140)
  titulo?: string | null;

  @IsString()
  @MaxLength(1200)
  texto!: string;

  @IsOptional()
  @IsIn(SITUACOES)
  situacao?: Situacao | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  link?: string | null;

  @IsString()
  @MaxLength(10)
  data!: string;
}

class PeriodoDto {
  @IsOptional()
  @IsString()
  @MaxLength(10)
  de?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  ate?: string;
}

/** Acompanhamento: o cliente lê, a equipe Timeless escreve de dentro da conta dele. */
@Controller("acompanhamento")
@UseGuards(JwtAuthGuard)
export class AcompanhamentoController {
  constructor(private readonly acompanhamento: AcompanhamentoService) {}

  @Requer("acompanhamento.read")
  @Get()
  lista(@CurrentUser() user: AuthenticatedUser, @Query() periodo: PeriodoDto) {
    return this.acompanhamento.lista(user.organizationId, periodo.de, periodo.ate);
  }

  @Requer("acompanhamento.manage")
  @Post()
  cria(@CurrentUser() user: AuthenticatedUser, @Body() dto: RegistroDto) {
    return this.acompanhamento.cria(user.organizationId, user.userId, dto);
  }

  @Requer("acompanhamento.manage")
  @Patch(":id")
  altera(@CurrentUser() user: AuthenticatedUser, @Param("id", ParseUUIDPipe) id: string, @Body() dto: RegistroDto) {
    return this.acompanhamento.altera(user.organizationId, id, dto);
  }

  @Requer("acompanhamento.manage")
  @Delete(":id")
  remove(@CurrentUser() user: AuthenticatedUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.acompanhamento.remove(user.organizationId, id);
  }
}
