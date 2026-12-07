-- Fase 6C Conversas e Kanban: foto do contato, leitura da IA por conversa e
-- webhook de saída para o CRM do cliente.
ALTER TABLE "leads" ADD COLUMN "foto_url" TEXT;
ALTER TABLE "leads" ADD COLUMN "foto_em" TIMESTAMP(3);

CREATE TABLE "leituras_da_conversa" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "lead_id" TEXT NOT NULL,
    "resumo" TEXT NOT NULL,
    "proximo_passo" TEXT,
    "alerta" TEXT,
    "temperatura" TEXT,
    "etapa" "LeadStatus",
    "venda_provavel" BOOLEAN NOT NULL DEFAULT false,
    "valor_centavos" INTEGER,
    "lida_ate" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "leituras_da_conversa_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "leituras_da_conversa_lead_id_key" ON "leituras_da_conversa"("lead_id");
CREATE INDEX "leituras_da_conversa_organization_id_updated_at_idx" ON "leituras_da_conversa"("organization_id", "updated_at");
ALTER TABLE "leituras_da_conversa" ADD CONSTRAINT "leituras_da_conversa_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "leituras_da_conversa" ADD CONSTRAINT "leituras_da_conversa_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "webhooks_do_crm" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "segredo_cifrado" TEXT NOT NULL,
    "eventos" TEXT[],
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "ultimo_envio_em" TIMESTAMP(3),
    "ultimo_status" INTEGER,
    "ultimo_erro" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "webhooks_do_crm_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "webhooks_do_crm_organization_id_key" ON "webhooks_do_crm"("organization_id");
ALTER TABLE "webhooks_do_crm" ADD CONSTRAINT "webhooks_do_crm_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
