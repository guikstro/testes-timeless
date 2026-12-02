-- Fase 5A: IA na camada grátis do Gemini. Liga e limite por cliente, registro
-- de cada pedido (para a cota do dia) e textos guardados para poupar cota.
ALTER TABLE "organizations" ADD COLUMN "ia_ligada" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "organizations" ADD COLUMN "ia_limite_diario" INTEGER;

CREATE TABLE "ia_usos" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "recurso" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "tokens_entrada" INTEGER NOT NULL DEFAULT 0,
    "tokens_saida" INTEGER NOT NULL DEFAULT 0,
    "resultado" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ia_usos_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ia_usos_organization_id_created_at_idx" ON "ia_usos"("organization_id", "created_at");
CREATE INDEX "ia_usos_created_at_idx" ON "ia_usos"("created_at");
ALTER TABLE "ia_usos" ADD CONSTRAINT "ia_usos_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ia_respostas_guardadas" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "recurso" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "conteudo" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ia_respostas_guardadas_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ia_respostas_guardadas_organization_id_recurso_chave_key" ON "ia_respostas_guardadas"("organization_id", "recurso", "chave");
ALTER TABLE "ia_respostas_guardadas" ADD CONSTRAINT "ia_respostas_guardadas_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
