import { Module } from "@nestjs/common";
import { QueueModule } from "../../common/queue/queue.module";
import { ConversionEventsModule } from "./conversion-events.module";
import { MetaConnectionsController } from "./meta-connections.controller";
import { MetaConnectionsService } from "./meta-connections.service";
import { InstagramController } from "./instagram.controller";
import { InstagramService } from "./instagram.service";

@Module({
  imports: [QueueModule, ConversionEventsModule],
  controllers: [MetaConnectionsController, InstagramController],
  providers: [MetaConnectionsService, InstagramService],
})
export class MetaConnectionsModule {}
