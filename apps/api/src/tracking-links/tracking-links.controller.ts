import { janelaDaConsulta } from "../common/janela-da-consulta";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Requer } from "../common/permissoes/requer.decorator";
import { AuthenticatedUser } from "../auth/jwt-payload.interface";
import { PaginationQueryDto } from "../common/dto/pagination.dto";
import { TrackingLinksService } from "./tracking-links.service";
import { CreateTrackingLinkDto } from "./dto/create-tracking-link.dto";
import { autorDe } from "../auditoria/auditoria.service";
import { UpdateTrackingLinkDto } from "./dto/update-tracking-link.dto";
import { AnaliseDeCliquesService } from "./analise-de-cliques.service";

/** As janelas aceitas na análise; qualquer outra vira 30 dias. */
/** O período da análise: `de`/`ate` (período global) ou `days`, contado até hoje. */
const janelaDaAnalise = (days?: string, de?: string, ate?: string) => janelaDaConsulta({ days, de, ate });

@Controller("tracking-links")
@UseGuards(JwtAuthGuard)
export class TrackingLinksController {
  constructor(
    private readonly trackingLinksService: TrackingLinksService,
    private readonly analise: AnaliseDeCliquesService,
  ) {}

  // Antes de ":id", senão "funil" seria lido como um id e recusado.
  @Requer("link.read")
  @Get("funil")
  funil(
    @CurrentUser() user: AuthenticatedUser,
    @Query("days") days?: string,
    @Query("de") de?: string,
    @Query("ate") ate?: string,
  ) {
    return this.analise.funilPorLink(user.organizationId, janelaDaAnalise(days, de, ate));
  }

  @Requer("link.read")
  @Get(":id/analise")
  analiseDoLink(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("days") days?: string,
    @Query("de") de?: string,
    @Query("ate") ate?: string,
  ) {
    return this.analise.analiseDoLink(user.organizationId, id, janelaDaAnalise(days, de, ate));
  }

  @Requer("link.manage")
  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTrackingLinkDto) {
    return this.trackingLinksService.create(autorDe(user), dto);
  }

  @Requer("link.read")
  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query() pagination: PaginationQueryDto) {
    return this.trackingLinksService.list(user.organizationId, pagination);
  }

  @Requer("link.read")
  @Get(":id")
  findOne(@CurrentUser() user: AuthenticatedUser, @Param("id", ParseUUIDPipe) id: string) {
    return this.trackingLinksService.findOne(user.organizationId, id);
  }

  @Requer("link.manage")
  @Patch(":id")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateTrackingLinkDto,
  ) {
    return this.trackingLinksService.update(autorDe(user), id, dto);
  }

  @Requer("link.manage")
  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentUser() user: AuthenticatedUser, @Param("id", ParseUUIDPipe) id: string): Promise<void> {
    await this.trackingLinksService.remove(autorDe(user), id);
  }
}
