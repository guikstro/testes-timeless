-- Fase 6A: avisos por cliente, por e-mail e WhatsApp.
CREATE TABLE "destinatarios_de_aviso" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT,
    "whatsapp" TEXT,
    "eventos" TEXT[],
    "espera_minutos" INTEGER NOT NULL DEFAULT 30,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "destinatarios_de_aviso_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "destinatarios_de_aviso_organization_id_idx" ON "destinatarios_de_aviso"("organization_id");
ALTER TABLE "destinatarios_de_aviso" ADD CONSTRAINT "destinatarios_de_aviso_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "avisos_enviados" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "destinatario_id" TEXT,
    "canal" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "lead_id" TEXT,
    "chave" TEXT NOT NULL,
    "situacao" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "assunto" TEXT,
    "erro" TEXT,
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "enviar_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "enviado_em" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "avisos_enviados_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "avisos_enviados_chave_key" ON "avisos_enviados"("chave");
CREATE INDEX "avisos_enviados_situacao_enviar_em_idx" ON "avisos_enviados"("situacao", "enviar_em");
CREATE INDEX "avisos_enviados_organization_id_created_at_idx" ON "avisos_enviados"("organization_id", "created_at");
ALTER TABLE "avisos_enviados" ADD CONSTRAINT "avisos_enviados_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "avisos_enviados" ADD CONSTRAINT "avisos_enviados_destinatario_id_fkey" FOREIGN KEY ("destinatario_id") REFERENCES "destinatarios_de_aviso"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "configuracao_da_plataforma" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "avisos_organization_id" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "configuracao_da_plataforma_pkey" PRIMARY KEY ("id")
);
