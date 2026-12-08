import { Module } from "@nestjs/common";
import { GoogleConversionsController } from "./google-conversions.controller";
import { GoogleConversionsService } from "./google-conversions.service";
import { EnvioDoGoogleAdsController, GoogleAdsScriptController } from "./script/google-ads-script.controller";
import { GoogleAdsScriptService } from "./script/google-ads-script.service";
import { ControleDoGoogleAdsController } from "./controle/controle-do-google-ads.controller";
import { ControleDoGoogleAdsService } from "./controle/controle-do-google-ads.service";
import { GoogleAdsApiClient } from "./controle/google-ads-api.client";

@Module({
  controllers: [
    GoogleConversionsController,
    GoogleAdsScriptController,
    EnvioDoGoogleAdsController,
    ControleDoGoogleAdsController,
  ],
  providers: [GoogleConversionsService, GoogleAdsScriptService, ControleDoGoogleAdsService, GoogleAdsApiClient],
})
export class GoogleConversionsModule {}
