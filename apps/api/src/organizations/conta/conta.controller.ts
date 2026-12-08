import { Body, Controller, Delete, Patch, Post, UseGuards } from "@nestjs/common";
import { IsIn, IsString, MaxLength, MinLength } from "class-validator";
import { Transform } from "class-transformer";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Requer } from "../../common/permissoes/requer.decorator";
import { AuthenticatedUser } from "../../auth/jwt-payload.interface";
import { EnviarLogoDto } from "../dto/enviar-logo.dto";
import { ContaService, Tema, TEMAS } from "./conta.service";

class SalvaTemaDto {
  @IsIn(TEMAS)
  tema!: Tema;
}

class SalvaNomeDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : value))
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  nome!: string;
}

/** Nome, foto e tema de quem está logado; qualquer pessoa da conta mexe no que é seu. */
@Controller("conta")
@UseGuards(JwtAuthGuard)
export class ContaController {
  constructor(private readonly conta: ContaService) {}

  @Requer()
  @Patch("tema")
  salvaTema(@CurrentUser() user: AuthenticatedUser, @Body() dto: SalvaTemaDto) {
    return this.conta.salvaTema(user.userId, dto.tema);
  }

  @Requer()
  @Patch("nome")
  salvaNome(@CurrentUser() user: AuthenticatedUser, @Body() dto: SalvaNomeDto) {
    return this.conta.salvaNome(user.userId, dto.nome);
  }

  @Requer()
  @Post("foto")
  enviaFoto(@CurrentUser() user: AuthenticatedUser, @Body() dto: EnviarLogoDto) {
    return this.conta.enviaFoto(user.userId, dto.arquivo);
  }

  @Requer()
  @Delete("foto")
  removeFoto(@CurrentUser() user: AuthenticatedUser) {
    return this.conta.removeFoto(user.userId);
  }
}
