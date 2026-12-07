import { Module } from "@nestjs/common";
import { NotificationsModule } from "../../notifications/notifications.module";
import { CrmController } from "./crm.controller";

@Module({
  imports: [NotificationsModule],
  controllers: [CrmController],
})
export class CrmModule {}
