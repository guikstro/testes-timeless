-- Fase 4C: foto de perfil e tema por pessoa; estilo visual por cliente.
ALTER TABLE "users" ADD COLUMN "avatar_url" TEXT;
ALTER TABLE "users" ADD COLUMN "tema" TEXT;
ALTER TABLE "organizations" ADD COLUMN "estilo" TEXT;
