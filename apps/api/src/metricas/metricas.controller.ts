import { Controller, Get, HttpStatus, Query, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Requer } from "../common/permissoes/requer.decorator";
import { AuthenticatedUser } from "../auth/jwt-payload.interface";
import { AppException } from "../common/exceptions/app-exception";
import { MetricasService } from "./metricas.service";
import { MetricasQueryDto } from "./dto/metricas-query.dto";

/** Os números do painel, de um lugar só. Ver docs/metricas.md. */
@Controller("metricas")
@UseGuards(JwtAuthGuard)
@Requer("analytics.read")
export class MetricasController {
  constructor(private readonly metricas: MetricasService) {}

  @Get()
  doPeriodo(@CurrentUser() user: AuthenticatedUser, @Query() query: MetricasQueryDto) {
    if (query.de > query.ate) {
      throw new AppException("VALIDATION_ERROR", "A data inicial não pode ser depois da final.", HttpStatus.BAD_REQUEST);
    }
    return this.metricas.doPeriodo(user.organizationId, { de: query.de, ate: query.ate }, query.plataforma ?? null);
  }
}
