import { Body, Controller, Delete, Patch, Post, UseGuards } from "@nestjs/common";
import { IsIn } from "class-validator";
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

/** Foto e tema de quem está logado; qualquer pessoa da conta mexe no que é seu. */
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
