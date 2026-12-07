import { Module } from "@nestjs/common";
import { NotificationsModule } from "../notifications/notifications.module";
import { WhatsAppConnectionsModule } from "../integrations/whatsapp/whatsapp-connections.module";
import { AdminAvisosController, AvisosController } from "./avisos.controller";
import { AvisosService } from "./avisos.service";

@Module({
  imports: [NotificationsModule, WhatsAppConnectionsModule],
  controllers: [AvisosController, AdminAvisosController],
  providers: [AvisosService],
  exports: [AvisosService],
})
export class AvisosModule {}
