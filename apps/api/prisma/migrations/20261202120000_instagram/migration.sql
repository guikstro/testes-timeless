-- Instagram: perfil, seguidores por dia e desempenho de cada publicação.
CREATE TABLE "instagram_perfis" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "ig_id" TEXT NOT NULL,
    "usuario" TEXT,
    "nome" TEXT,
    "foto_url" TEXT,
    "seguidores" INTEGER,
    "publicacoes" INTEGER,
    "atualizado_em" TIMESTAMP(3),
    "erro" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "instagram_perfis_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "instagram_perfis_organization_id_key" ON "instagram_perfis"("organization_id");
ALTER TABLE "instagram_perfis" ADD CONSTRAINT "instagram_perfis_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "instagram_seguidores_dia" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "dia" DATE NOT NULL,
    "seguidores" INTEGER NOT NULL,
    CONSTRAINT "instagram_seguidores_dia_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "instagram_seguidores_dia_organization_id_dia_key" ON "instagram_seguidores_dia"("organization_id", "dia");
ALTER TABLE "instagram_seguidores_dia" ADD CONSTRAINT "instagram_seguidores_dia_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "instagram_midias" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "media_id" TEXT NOT NULL,
    "formato" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "legenda" TEXT,
    "link" TEXT,
    "capa_url" TEXT,
    "publicado_em" TIMESTAMP(3) NOT NULL,
    "curtidas" INTEGER,
    "comentarios" INTEGER,
    "visualizacoes" INTEGER,
    "alcance" INTEGER,
    "salvamentos" INTEGER,
    "compartilhamentos" INTEGER,
    "interacoes" INTEGER,
    "tempo_medio_ms" INTEGER,
    "atualizado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "instagram_midias_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "instagram_midias_organization_id_media_id_key" ON "instagram_midias"("organization_id", "media_id");
CREATE INDEX "instagram_midias_organization_id_publicado_em_idx" ON "instagram_midias"("organization_id", "publicado_em");
ALTER TABLE "instagram_midias" ADD CONSTRAINT "instagram_midias_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Mesma regra da migração de segurança: tabela nova nasce com RLS ligado,
-- fechada para o acesso público do Supabase.
ALTER TABLE "instagram_perfis" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "instagram_seguidores_dia" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "instagram_midias" ENABLE ROW LEVEL SECURITY;
