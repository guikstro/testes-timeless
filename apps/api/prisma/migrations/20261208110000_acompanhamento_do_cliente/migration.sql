-- Papel do cliente que só acompanha o trabalho.
ALTER TYPE "MembershipRole" ADD VALUE IF NOT EXISTS 'CLIENTE';

-- O que a equipe Timeless registra para o cliente.
CREATE TABLE "registros_de_acompanhamento" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "trilha" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "titulo" TEXT,
    "texto" TEXT NOT NULL,
    "situacao" TEXT,
    "link" TEXT,
    "data" DATE NOT NULL,
    "autor_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "registros_de_acompanhamento_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "registros_de_acompanhamento_organization_id_data_idx" ON "registros_de_acompanhamento"("organization_id", "data");

ALTER TABLE "registros_de_acompanhamento" ADD CONSTRAINT "registros_de_acompanhamento_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
