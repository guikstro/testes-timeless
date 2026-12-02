import { Module } from "@nestjs/common";
import { TrackingLinksController } from "./tracking-links.controller";
import { TrackingLinksService } from "./tracking-links.service";
import { AnaliseDeCliquesService } from "./analise-de-cliques.service";

@Module({
  controllers: [TrackingLinksController],
  providers: [TrackingLinksService, AnaliseDeCliquesService],
  exports: [TrackingLinksService],
})
export class TrackingLinksModule {}
