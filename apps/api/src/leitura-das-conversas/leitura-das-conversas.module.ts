import { AvisosModule } from "../avisos/avisos.module";
import { WhatsAppConnectionsModule } from "../integrations/whatsapp/whatsapp-connections.module";
import { Module } from "@nestjs/common";
import { IaModule } from "../ia/ia.module";
import { SalesModule } from "../sales/sales.module";
import { ConversionEventsModule } from "../integrations/meta/conversion-events.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { LeituraDasConversasController } from "./leitura-das-conversas.controller";
import { LeituraDasConversasService } from "./leitura-das-conversas.service";

/** A IA lendo as conversas para o Kanban (Fase 6C, no lugar da 5B). */
@Module({
  imports: [IaModule, SalesModule, ConversionEventsModule, NotificationsModule, WhatsAppConnectionsModule, AvisosModule],
  controllers: [LeituraDasConversasController],
  providers: [LeituraDasConversasService],
})
export class LeituraDasConversasModule {}
