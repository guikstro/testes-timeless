-- Recargas de contas pré-pagas (Google por Pix ou boleto), para o saldo.
ALTER TYPE "AuditAction" ADD VALUE 'AD_TOPUP_CREATED';
ALTER TYPE "AuditAction" ADD VALUE 'AD_TOPUP_DELETED';

CREATE TABLE "ad_top_ups" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "platform" "AdPlatform" NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "paid_on" DATE NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ad_top_ups_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ad_top_ups_organization_id_platform_paid_on_idx" ON "ad_top_ups"("organization_id", "platform", "paid_on");
ALTER TABLE "ad_top_ups" ADD CONSTRAINT "ad_top_ups_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Tabela nova nasce com RLS ligado, fechada para o acesso público do Supabase.
ALTER TABLE "ad_top_ups" ENABLE ROW LEVEL SECURITY;
