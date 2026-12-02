BEGIN;
-- Desfaz 20261202220000_origem_do_contato. Rodar à mão (psql), numa transação.
-- Apaga também o registro da migration, para o `prisma migrate deploy`
-- poder aplicá-la de novo.
-- Os dois valores de AuditAction ficam: o Postgres não remove valor de enum,
-- e linhas de auditoria já gravadas com eles continuam válidas.
DROP INDEX IF EXISTS "leads_organization_id_first_contact_at_idx";
ALTER TABLE "leads"
  DROP COLUMN IF EXISTS "origem",
  DROP COLUMN IF EXISTS "origem_sugerida",
  DROP COLUMN IF EXISTS "fora_das_metricas",
  DROP COLUMN IF EXISTS "motivo_fora_das_metricas",
  DROP COLUMN IF EXISTS "fora_das_metricas_em";
DROP TYPE IF EXISTS "OrigemDoContato";
DROP TYPE IF EXISTS "MotivoForaDasMetricas";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261202220000_origem_do_contato';
COMMIT;
