-- CreateEnum
CREATE TYPE "StatusAssinatura" AS ENUM ('PENDENTE', 'ATIVA', 'PAUSADA', 'CANCELADA');

-- CreateTable
CREATE TABLE "Assinatura" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "planoCodigo" "CodigoPlano" NOT NULL,
    "status" "StatusAssinatura" NOT NULL DEFAULT 'PENDENTE',
    "precoMensal" DECIMAL(10,2) NOT NULL,
    "mercadoPagoId" VARCHAR(80),
    "ativadaEm" TIMESTAMPTZ(3),
    "encerradaEm" TIMESTAMPTZ(3),
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Assinatura_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "assinatura_mercado_pago_uq" ON "Assinatura"("mercadoPagoId");

-- CreateIndex
CREATE INDEX "assinatura_usuario_data_idx" ON "Assinatura"("usuarioId", "criadoEm");

-- AddForeignKey
ALTER TABLE "Assinatura" ADD CONSTRAINT "Assinatura_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assinatura" ADD CONSTRAINT "Assinatura_planoCodigo_fkey" FOREIGN KEY ("planoCodigo") REFERENCES "Plano"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

