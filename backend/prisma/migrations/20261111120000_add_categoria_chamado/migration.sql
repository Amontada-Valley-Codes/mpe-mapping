-- CreateEnum
CREATE TYPE "CategoriaChamado" AS ENUM ('DUVIDA', 'PROBLEMA_TECNICO', 'PROBLEMA_DADOS', 'SUGESTAO');

-- AlterTable: os chamados que já existem ficam como dúvida.
ALTER TABLE "Chamado" ADD COLUMN "categoria" "CategoriaChamado" NOT NULL DEFAULT 'DUVIDA';
