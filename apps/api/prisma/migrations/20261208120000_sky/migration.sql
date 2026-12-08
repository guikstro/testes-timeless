-- Fase 7B: a Sky de cada conta e os dias de uso do painel.
ALTER TABLE "organizations" ADD COLUMN "sky" JSONB;

CREATE TABLE "dias_de_uso" (
    "organization_id" TEXT NOT NULL,
    "dia" DATE NOT NULL,
    CONSTRAINT "dias_de_uso_pkey" PRIMARY KEY ("organization_id", "dia")
);

ALTER TABLE "dias_de_uso" ADD CONSTRAINT "dias_de_uso_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
