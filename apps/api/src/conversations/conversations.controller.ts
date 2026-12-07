import { Controller, Get, Headers, HttpStatus, Param, ParseUUIDPipe, Query, Res, UseGuards } from "@nestjs/common";
import type { Response } from "express";
import { AppException } from "../common/exceptions/app-exception";
import { PrismaService } from "../common/prisma/prisma.service";
import { MidiasDaConversaService } from "../integrations/whatsapp/midias-da-conversa.service";
import { intervaloPedido } from "./intervalo-pedido";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Requer } from "../common/permissoes/requer.decorator";
import { AuthenticatedUser } from "../auth/jwt-payload.interface";
import { ConversationsService } from "./conversations.service";
import { ListConversationsDto } from "./dto/list-conversations.dto";

@Controller("conversations")
@UseGuards(JwtAuthGuard)
@Requer("conversation.read")
export class ConversationsController {
  constructor(
    private readonly conversations: ConversationsService,
    private readonly prisma: PrismaService,
    private readonly midias: MidiasDaConversaService,
  ) {}

  /** A caixa de entrada: conversas da organização, a mais recente primeiro. */
  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: ListConversationsDto) {
    return this.conversations.list(user.organizationId, { status: query.status, search: query.search, de: query.de, ate: query.ate });
  }

  /**
   * O áudio de uma mensagem, só para quem é da organização dela. Responde a
   * pedidos de trecho (`Range`): o Safari não toca áudio sem isso.
   */
  @Get("midia/:messageId")
  async midia(
    @CurrentUser() user: AuthenticatedUser,
    @Param("messageId", ParseUUIDPipe) messageId: string,
    @Headers("range") range: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const mensagem = await this.prisma.message.findFirst({
      where: { id: messageId, conversation: { organizationId: user.organizationId } },
      select: { midiaNome: true },
    });
    const arquivo = mensagem?.midiaNome ? await this.midias.ler(mensagem.midiaNome) : null;
    if (!arquivo) throw new AppException("NOT_FOUND", "Áudio não encontrado.", HttpStatus.NOT_FOUND);

    const total = arquivo.bytes.length;
    res.setHeader("Content-Type", arquivo.tipo);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "private, max-age=86400");
    const trecho = intervaloPedido(range, total);
    if (trecho) {
      res.status(206);
      res.setHeader("Content-Range", `bytes ${trecho.inicio}-${trecho.fim}/${total}`);
      res.setHeader("Content-Length", String(trecho.fim - trecho.inicio + 1));
      res.end(arquivo.bytes.subarray(trecho.inicio, trecho.fim + 1));
      return;
    }
    res.setHeader("Content-Length", String(total));
    res.end(arquivo.bytes);
  }
}
