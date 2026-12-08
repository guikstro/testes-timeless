import { Body, Controller, Get, HttpStatus, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Requer } from "../common/permissoes/requer.decorator";
import { AppException } from "../common/exceptions/app-exception";
import { AuthenticatedUser } from "../auth/jwt-payload.interface";
import { AuditoriaService, autorDe } from "../auditoria/auditoria.service";
import { PrismaService } from "../common/prisma/prisma.service";
import { AnalisesService } from "./analises.service";
import { ChatService } from "./chat.service";
import { IaService } from "./ia.service";
import { AjustesDaIaDto, AnaliseDoRelatorioDto, LeituraDoInicioDto, PerguntaAoChatDto } from "./dto/ia.dto";

@Controller("ia")
@UseGuards(JwtAuthGuard)
export class IaController {
  constructor(
    private readonly ia: IaService,
    private readonly chat: ChatService,
    private readonly analises: AnalisesService,
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  /** O chat sobre os números. Só métricas agregadas chegam à IA. */
  @Requer("analytics.read")
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post("chat")
  pergunta(@CurrentUser() user: AuthenticatedUser, @Body() corpo: PerguntaAoChatDto) {
    return this.chat.conversa(user.organizationId, corpo.pergunta.trim(), corpo.historico ?? []);
  }

  @Requer("analytics.read")
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post("analise-do-relatorio")
  analiseDoRelatorio(@CurrentUser() user: AuthenticatedUser, @Body() corpo: AnaliseDoRelatorioDto) {
    return this.analises.analiseDoRelatorio(user.organizationId, corpo.dados, corpo.refazer ?? false);
  }

  @Requer("analytics.read")
  @Get("leitura-do-inicio")
  leituraDoInicio(@CurrentUser() user: AuthenticatedUser, @Query() query: LeituraDoInicioDto) {
    if (query.de > query.ate) {
      throw new AppException("VALIDATION_ERROR", "A data inicial não pode ser depois da final.", HttpStatus.BAD_REQUEST);
    }
    return this.analises.leituraDoInicio(user.organizationId, { de: query.de, ate: query.ate });
  }

  @Requer("settings.read")
  @Get("situacao")
  situacao(@CurrentUser() user: AuthenticatedUser) {
    return this.ia.situacao(user.organizationId);
  }

  @Requer("settings.manage")
  @Patch("ajustes")
  async ajustes(@CurrentUser() user: AuthenticatedUser, @Body() corpo: AjustesDaIaDto) {
    const campos = { iaLigada: true, iaLimiteDiario: true } as const;
    // O limite diário reparte a cota grátis entre os clientes: só a equipe Timeless muda.
    const daTimeless =
      user.impersonating ||
      (await this.prisma.user.findUnique({ where: { id: user.userId }, select: { platformRole: true } }))
        ?.platformRole != null;
    const antes = await this.prisma.organization.findUnique({ where: { id: user.organizationId }, select: campos });
    const depois = await this.prisma.organization.update({
      where: { id: user.organizationId },
      data: {
        ...(corpo.ligada !== undefined ? { iaLigada: corpo.ligada } : {}),
        ...(corpo.limiteDiario !== undefined && daTimeless
          ? { iaLimiteDiario: corpo.limiteDiario }
          : {}),
      },
      select: campos,
    });
    if (JSON.stringify(antes) !== JSON.stringify(depois)) {
      await this.auditoria.registra(autorDe(user), {
        acao: "ORGANIZATION_UPDATED",
        entidade: "Ia",
        entidadeId: user.organizationId,
        antes,
        depois,
      });
    }
    return this.ia.situacao(user.organizationId);
  }
}
