-- CreateEnum
CREATE TYPE "estado_acesso" AS ENUM ('PENDENTE', 'LIBERADO', 'SUSPENSO');

-- AlterTable
ALTER TABLE "Empresa" ADD COLUMN     "estadoAcesso" "estado_acesso" NOT NULL DEFAULT 'PENDENTE';
