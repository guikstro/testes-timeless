import { Module } from "@nestjs/common";
import { TrackingController } from "./tracking.controller";
import { TrackingService } from "./tracking.service";
import { LocalizacaoDoClique } from "./localizacao-do-clique";

@Module({
  controllers: [TrackingController],
  providers: [TrackingService, LocalizacaoDoClique],
})
export class TrackingModule {}
