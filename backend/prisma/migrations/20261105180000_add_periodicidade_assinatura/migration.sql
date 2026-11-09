-- CreateEnum
CREATE TYPE "PeriodicidadeAssinatura" AS ENUM ('MENSAL', 'ANUAL');

-- AlterTable: as assinaturas que já existem continuam mensais.
ALTER TABLE "Assinatura" ADD COLUMN "periodicidade" "PeriodicidadeAssinatura" NOT NULL DEFAULT 'MENSAL';
