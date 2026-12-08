import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { IdDaRequisicaoMiddleware } from "./common/observabilidade/id-da-requisicao.middleware";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerModule } from "@nestjs/throttler";
import { RedisThrottlerStorage } from "./common/throttling/redis-throttler.storage";
import { ThrottlingModule } from "./common/throttling/throttling.module";
import { UsuarioOuIpThrottlerGuard } from "./common/throttling/throttler.guard";
import { PADRAO } from "./common/throttling/limites";
import { PrismaModule } from "./common/prisma/prisma.module";
import { EncryptionModule } from "./common/encryption/encryption.module";
import { EmailModule } from "./common/email/email.module";
import { AuthModule } from "./auth/auth.module";
import { OrganizationsModule } from "./organizations/organizations.module";
import { HealthModule } from "./health/health.module";
import { TrackingLinksModule } from "./tracking-links/tracking-links.module";
import { AssistenteModule } from "./assistente/assistente.module";
import { IaModule } from "./ia/ia.module";
import { SkyModule } from "./sky/sky.module";
import { TrackingModule } from "./tracking/tracking.module";
import { WhatsAppWebhookModule } from "./whatsapp-webhook/whatsapp-webhook.module";
import { WhatsAppConnectionsModule } from "./integrations/whatsapp/whatsapp-connections.module";
import { LeadsModule } from "./leads/leads.module";
import { ClassificationModule } from "./classification/classification.module";
import { MetaConnectionsModule } from "./integrations/meta/meta-connections.module";
import { CampaignsModule } from "./campaigns/campaigns.module";
import { AdminModule } from "./admin/admin.module";
import { AnalyticsModule } from "./analytics/analytics.module";
import { MetricasModule } from "./metricas/metricas.module";
import { PresencaLocalModule } from "./presenca-local/presenca-local.module";
import { BudgetsModule } from "./budgets/budgets.module";
import { ControleDeAnunciosModule } from "./integrations/meta/controle-de-anuncios.module";
import { NotificationsStreamModule } from "./notifications/notifications-stream.module";
import { ConversationsModule } from "./conversations/conversations.module";
import { TelemetriaModule } from "./telemetria/telemetria.module";
import { AuditoriaModule } from "./auditoria/auditoria.module";
import { OrigemDaRequisicaoMiddleware } from "./auditoria/contexto-da-requisicao";
import { GoogleConversionsModule } from "./integrations/google/google-conversions.module";
import { PerfilDaEmpresaModule } from "./integrations/perfil-da-empresa/perfil-da-empresa.module";
import { WorkerModule } from "./worker/worker.module";
import { AvisosModule } from "./avisos/avisos.module";
import { AcompanhamentoModule } from "./acompanhamento/acompanhamento.module";
import { SalesModule } from "./sales/sales.module";
import { CrmModule } from "./integrations/crm/crm.module";
import { LeituraDasConversasModule } from "./leitura-das-conversas/leitura-das-conversas.module";
import { ObservabilidadeModule } from "./observabilidade/observabilidade.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    /*
      Um teto só, definido aqui, e apertado rota a rota com `@Throttle`.
      Declarar vários tetos nomeados no módulo faria todos valerem para toda
      requisição, e o teto de login passaria a valer para o dashboard.
    */
    ThrottlingModule,
    ThrottlerModule.forRootAsync({
      inject: [RedisThrottlerStorage],
      useFactory: (storage: RedisThrottlerStorage) => ({ throttlers: [PADRAO], storage }),
    }),
    PrismaModule,
    AuditoriaModule,
    EncryptionModule,
    EmailModule,
    AuthModule,
    OrganizationsModule,
    HealthModule,
    TrackingLinksModule,
    AssistenteModule,
    IaModule,
    SkyModule,
    TrackingModule,
    WhatsAppWebhookModule,
    WhatsAppConnectionsModule,
    LeadsModule,
    CrmModule,
    LeituraDasConversasModule,
    ClassificationModule,
    MetaConnectionsModule,
    ControleDeAnunciosModule,
    CampaignsModule,
    AdminModule,
    AnalyticsModule,
    MetricasModule,
    PresencaLocalModule,
    BudgetsModule,
    NotificationsStreamModule,
    ConversationsModule,
    GoogleConversionsModule,
    PerfilDaEmpresaModule,
    TelemetriaModule,
    WorkerModule,
    AvisosModule,
    AcompanhamentoModule,
    SalesModule,
    ObservabilidadeModule,
  ],
  providers: [
    // Global: uma rota nova nasce protegida, e abrir exceção exige escrever
    // `@SkipThrottle` de propósito, que é visível na revisão.
    { provide: APP_GUARD, useClass: UsuarioOuIpThrottlerGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Em tudo: o identificador precisa existir antes de qualquer erro, e um
    // erro pode acontecer em qualquer rota.
    consumer.apply(IdDaRequisicaoMiddleware).forRoutes("{*caminho}");
    // Também em tudo: é de onde a auditoria tira o IP e o aparelho.
    consumer.apply(OrigemDaRequisicaoMiddleware).forRoutes("{*caminho}");
  }
}
