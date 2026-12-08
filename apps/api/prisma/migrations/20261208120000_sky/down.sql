-- Desfaz 20261208120000_sky. Apaga as personalizações da Sky e os dias de uso.
BEGIN;
DROP TABLE IF EXISTS "dias_de_uso";
ALTER TABLE "organizations" DROP COLUMN IF EXISTS "sky";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261208120000_sky';
COMMIT;
