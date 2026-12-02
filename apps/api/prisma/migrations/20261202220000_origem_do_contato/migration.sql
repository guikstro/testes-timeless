-- Fase 1: origem do contato e "fora das métricas". Reversível: ver down.sql.
CREATE TYPE "OrigemDoContato" AS ENUM ('ANUNCIO', 'LINK_RASTREAVEL', 'ORGANICO_DIRETO', 'DESCONHECIDO');
CREATE TYPE "MotivoForaDasMetricas" AS ENUM ('NAO_E_LEAD', 'CONTATO_EXISTENTE', 'ARQUIVADO');

ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'LEAD_EXCLUDED_FROM_METRICS';
ALTER TYPE "AuditAction" ADD VALUE IF NOT EXISTS 'LEAD_INCLUDED_IN_METRICS';

ALTER TABLE "leads"
  ADD COLUMN "origem" "OrigemDoContato" NOT NULL DEFAULT 'DESCONHECIDO',
  ADD COLUMN "origem_sugerida" "OrigemDoContato",
  ADD COLUMN "fora_das_metricas" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "motivo_fora_das_metricas" "MotivoForaDasMetricas",
  ADD COLUMN "fora_das_metricas_em" TIMESTAMP(3);

CREATE INDEX "leads_organization_id_first_contact_at_idx" ON "leads"("organization_id", "first_contact_at");

-- Preenche a origem a partir da atribuição de primeiro toque, com a mesma
-- regra de origemDaMensagem(): anúncio da Meta, ou clique com identificador de
-- plataforma ou meio pago, é anúncio; outro clique é link; sem clique é direto.
UPDATE "leads" AS l
SET "origem" = (CASE
  WHEN a."method" = 'CTWA_REFERRAL' THEN 'ANUNCIO'
  WHEN a."method" = 'TRACKING_LINK' AND (
       c."gclid" IS NOT NULL OR c."fbclid" IS NOT NULL OR c."ctwa_clid" IS NOT NULL
    OR c."campaign_id" IS NOT NULL OR c."ad_id" IS NOT NULL
    OR lower(trim(c."utm_medium")) IN ('cpc','ppc','cpm','paid','paid_social','paidsocial','paid-social','display')
  ) THEN 'ANUNCIO'
  WHEN a."method" = 'TRACKING_LINK' THEN 'LINK_RASTREAVEL'
  ELSE 'ORGANICO_DIRETO'
END)::"OrigemDoContato"
FROM "attributions" AS a
LEFT JOIN "tracking_clicks" AS c ON c."id" = a."tracking_click_id"
WHERE a."lead_id" = l."id";
