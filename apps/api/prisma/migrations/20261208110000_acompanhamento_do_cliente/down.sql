DROP TABLE IF EXISTS "registros_de_acompanhamento";

-- Quem era CLIENTE volta a MEMBER sem área nenhuma (não vê nada até alguém liberar).
UPDATE "memberships" SET "role" = 'MEMBER', "areas" = '{}' WHERE "role" = 'CLIENTE';
ALTER TYPE "MembershipRole" RENAME TO "MembershipRole_old";
CREATE TYPE "MembershipRole" AS ENUM ('OWNER', 'ADMIN', 'MEMBER');
ALTER TABLE "memberships" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "memberships" ALTER COLUMN "role" TYPE "MembershipRole" USING ("role"::text::"MembershipRole");
ALTER TABLE "memberships" ALTER COLUMN "role" SET DEFAULT 'OWNER';
DROP TYPE "MembershipRole_old";
