import { Module } from "@nestjs/common";
import { NotificationsService } from "./notifications.service";
import { PushService } from "./push.service";
import { WebhookDoCrmService } from "./webhook-do-crm.service";

/**
 * Só quem produz avisos.
 *
 * Fica separado do cano de tempo real porque os dois processos precisam de
 * metades diferentes: o worker produz e não tem conexão de navegador
 * nenhuma, a API faz as duas coisas. Importar o módulo inteiro no worker
 * abriria lá uma assinatura de Redis que ninguém leria.
 */
@Module({
  providers: [NotificationsService, PushService, WebhookDoCrmService],
  exports: [NotificationsService, PushService, WebhookDoCrmService],
})
export class NotificationsModule {}
