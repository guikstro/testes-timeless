-- Cidade, estado e país do clique (o IP não é gravado).
ALTER TABLE "tracking_clicks" ADD COLUMN "cidade" TEXT;
ALTER TABLE "tracking_clicks" ADD COLUMN "estado" TEXT;
ALTER TABLE "tracking_clicks" ADD COLUMN "pais" TEXT;
