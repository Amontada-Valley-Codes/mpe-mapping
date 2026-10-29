-- CreateEnum
CREATE TYPE "tipo_consentimento" AS ENUM ('NEWSLETTER', 'ALERTAS');

-- AlterEnum
ALTER TYPE "perfil" ADD VALUE 'CADASTRADO';

-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "codigoMunicipio" VARCHAR(10),
ADD COLUMN     "interesse" VARCHAR(80);

-- CreateTable
CREATE TABLE "Consentimento" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "tipo" "tipo_consentimento" NOT NULL,
    "versaoTermo" VARCHAR(20) NOT NULL,
    "concedidoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revogadoEm" TIMESTAMPTZ(3),

    CONSTRAINT "Consentimento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "consentimento_usuario_tipo_idx" ON "Consentimento"("usuarioId", "tipo");

-- AddForeignKey
ALTER TABLE "Consentimento" ADD CONSTRAINT "Consentimento_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
