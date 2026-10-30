-- A develop adicionou AnaliseDocumento.confiancaPorPagina (confianca do OCR por pagina)
-- no schema sem a migracao correspondente.
ALTER TABLE "AnaliseDocumento" ADD COLUMN "confiancaPorPagina" JSONB;
