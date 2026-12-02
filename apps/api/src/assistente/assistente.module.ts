import { Module } from "@nestjs/common";
import { AssistenteController } from "./assistente.controller";
import { BuscaService } from "./busca.service";
import { PainelService } from "./painel.service";
import { MetricasModule } from "../metricas/metricas.module";
import { IaModule } from "../ia/ia.module";

/** "Meu painel" (arrastar e soltar) e a barra de perguntas com RAG. */
@Module({
  imports: [MetricasModule, IaModule],
  controllers: [AssistenteController],
  providers: [PainelService, BuscaService],
})
export class AssistenteModule {}
