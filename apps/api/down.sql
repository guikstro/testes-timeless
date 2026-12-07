-- Desfaz 20261207100000_conversas_kanban_ia.
DROP TABLE IF EXISTS "webhooks_do_crm";
DROP TABLE IF EXISTS "leituras_da_conversa";
ALTER TABLE "leads" DROP COLUMN IF EXISTS "foto_em";
ALTER TABLE "leads" DROP COLUMN IF EXISTS "foto_url";
