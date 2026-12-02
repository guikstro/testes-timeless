import { Logger, Module } from "@nestjs/common";
import { MetricasModule } from "../metricas/metricas.module";
import { AnalisesService } from "./analises.service";
import { ChatService } from "./chat.service";
import { IaController } from "./ia.controller";
import { IaService } from "./ia.service";
import { MODELO_DE_IA, MODELO_PADRAO, ModeloGemini } from "./modelo";

/**
 * A IA da Fase 5, na camada grátis do Gemini. Sem `GEMINI_API_KEY` o modelo
 * fica nulo e cada recurso volta ao comportamento de antes, sem erro.
 */
@Module({
  imports: [MetricasModule],
  controllers: [IaController],
  providers: [
    {
      provide: MODELO_DE_IA,
      useFactory: () => {
        const chave = process.env.GEMINI_API_KEY?.trim();
        const nome = process.env.GEMINI_MODELO?.trim() || MODELO_PADRAO;
        new Logger("IaModule").log(JSON.stringify({ event: "ia", ligada: Boolean(chave), modelo: chave ? nome : null }));
        return chave ? new ModeloGemini(chave, nome) : null;
      },
    },
    IaService,
    ChatService,
    AnalisesService,
  ],
  exports: [IaService, ChatService],
})
export class IaModule {}
