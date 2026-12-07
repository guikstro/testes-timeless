import { Module } from "@nestjs/common";
import { ConversationsController } from "./conversations.controller";
import { ConversationsService } from "./conversations.service";
import { WhatsAppConnectionsModule } from "../integrations/whatsapp/whatsapp-connections.module";

@Module({
  imports: [WhatsAppConnectionsModule],
  controllers: [ConversationsController],
  providers: [ConversationsService],
})
export class ConversationsModule {}
