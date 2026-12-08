import { Body, Controller, Get, HttpCode, HttpStatus, Patch, Post, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Requer } from "../common/permissoes/requer.decorator";
import { AppException } from "../common/exceptions/app-exception";
import { AuthenticatedUser } from "../auth/jwt-payload.interface";
import { PecaTrancada, PersonalizacaoInvalida } from "./pecas";
import { SkyService } from "./sky.service";

/**
 * A Sky, a IA do painel (Fase 7B). Uma por conta: a personalização vale
 * para a equipe inteira. As peças se ganham usando o painel; o `PATCH`
 * recusa as que ainda estão trancadas.
 */
@Controller("sky")
@UseGuards(JwtAuthGuard)
export class SkyController {
  constructor(private readonly sky: SkyService) {}

  /** Quem vê o Início vê a Sky. Marca o dia de uso, menos na visita da equipe Timeless. */
  @Requer("analytics.read")
  @Get()
  le(@CurrentUser() user: AuthenticatedUser) {
    return this.sky.le(user.organizationId, !user.impersonating);
  }

  @Requer("analytics.read")
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Get("conquistas")
  conquistas(@CurrentUser() user: AuthenticatedUser) {
    return this.sky.conquistas(user.organizationId);
  }

  /** Muda a Sky da conta inteira: quem muda as configurações da conta. */
  @Requer("settings.manage")
  @Patch()
  async atualiza(@CurrentUser() user: AuthenticatedUser, @Body() corpo: unknown) {
    if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) {
      throw new AppException("VALIDATION_ERROR", "Pedido sem os campos da Sky.");
    }
    try {
      return { personalizacao: await this.sky.atualiza(user.organizationId, corpo as Record<string, unknown>) };
    } catch (erro) {
      if (erro instanceof PecaTrancada) {
        throw new AppException("PECA_TRANCADA", "Esta peça ainda não foi liberada. Ela se ganha usando o painel.", HttpStatus.FORBIDDEN);
      }
      if (erro instanceof PersonalizacaoInvalida) throw new AppException("VALIDATION_ERROR", erro.message);
      throw erro;
    }
  }

  /** O aviso "A Sky ganhou o …" foi visto. */
  @Requer("analytics.read")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post("avisos-vistos")
  async avisosVistos(@CurrentUser() user: AuthenticatedUser) {
    await this.sky.avisosVistos(user.organizationId);
  }

  /** O card do mês foi baixado. A conversa por voz entra aqui na 7C. */
  @Requer("analytics.read")
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post("registro")
  async registro(@CurrentUser() user: AuthenticatedUser, @Body() corpo: { evento?: unknown }) {
    if (user.impersonating) return;
    if (corpo?.evento !== "card-do-mes") throw new AppException("VALIDATION_ERROR", "Evento desconhecido.");
    await this.sky.registra(user.organizationId, "cardsDoMes");
  }
}
