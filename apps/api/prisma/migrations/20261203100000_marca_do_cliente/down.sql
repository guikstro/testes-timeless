-- Desfaz 20261203100000_marca_do_cliente.
ALTER TABLE "organizations" DROP COLUMN IF EXISTS "estilo";
ALTER TABLE "users" DROP COLUMN IF EXISTS "tema";
ALTER TABLE "users" DROP COLUMN IF EXISTS "avatar_url";
