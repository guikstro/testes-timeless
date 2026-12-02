-- Desfaz 20261203200000_ia_gratis.
DROP TABLE IF EXISTS "ia_respostas_guardadas";
DROP TABLE IF EXISTS "ia_usos";
ALTER TABLE "organizations" DROP COLUMN IF EXISTS "ia_limite_diario";
ALTER TABLE "organizations" DROP COLUMN IF EXISTS "ia_ligada";
