-- Áudios das conversas: o arquivo fica no armazenamento, aqui só o nome.
ALTER TABLE "messages" ADD COLUMN "midia_nome" TEXT;
ALTER TABLE "messages" ADD COLUMN "midia_tipo" TEXT;
ALTER TABLE "messages" ADD COLUMN "midia_segundos" INTEGER;
