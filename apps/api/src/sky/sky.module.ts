import { Module } from "@nestjs/common";
import { SkyController } from "./sky.controller";
import { SkyService } from "./sky.service";

/** A Sky: personalização por conta e peças ganhas usando o painel (Fase 7B). */
@Module({
  controllers: [SkyController],
  providers: [SkyService],
  exports: [SkyService],
})
export class SkyModule {}
