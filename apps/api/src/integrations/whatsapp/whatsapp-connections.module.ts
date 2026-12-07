import { MidiasDaConversaService } from "./midias-da-conversa.service";
import { Module } from "@nestjs/common";
import { WhatsAppConnectionsController } from "./whatsapp-connections.controller";
import { WhatsAppConnectionsService } from "./whatsapp-connections.service";
import { MotorWhatsApp } from "./motor-whatsapp";
import { LinkDeConexaoService } from "./link-de-conexao.service";
import { LinkPublicoController } from "./link-publico.controller";
import { RecuperaHistoricoService } from "./recupera-historico.service";
import { FotosDoContatoService } from "./fotos-do-contato.service";
import { NotificationsModule } from "../../notifications/notifications.module";

/**
 * Exporta o motor para existir uma cópia só no processo: o envio (fila) e
 * a entrada de eventos (`WhatsAppWebhookModule`) usam a mesma conexão.
 */
@Module({
  imports: [NotificationsModule],
  controllers: [WhatsAppConnectionsController, LinkPublicoController],
  providers: [WhatsAppConnectionsService, MotorWhatsApp, MidiasDaConversaService, LinkDeConexaoService, RecuperaHistoricoService, FotosDoContatoService],
  exports: [WhatsAppConnectionsService, MotorWhatsApp, MidiasDaConversaService, LinkDeConexaoService, RecuperaHistoricoService, FotosDoContatoService],
})
export class WhatsAppConnectionsModule {}
