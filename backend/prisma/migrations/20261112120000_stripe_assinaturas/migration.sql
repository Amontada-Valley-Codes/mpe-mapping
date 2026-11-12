-- Assinaturas com Stripe: cliente por usuário, assinatura, preços por plano
-- e eventos do webhook já processados. Só acrescenta colunas e uma tabela.
-- AlterTable
ALTER TABLE "Usuario" ADD COLUMN     "stripeCustomerId" VARCHAR(80);

-- AlterTable
ALTER TABLE "Plano" ADD COLUMN     "stripePortalId" VARCHAR(80),
ADD COLUMN     "stripePrecoAnualId" VARCHAR(80),
ADD COLUMN     "stripePrecoMensalId" VARCHAR(80),
ADD COLUMN     "stripeProdutoId" VARCHAR(80);

-- AlterTable
ALTER TABLE "AlteracaoPreco" ADD COLUMN     "aplicadaEm" TIMESTAMPTZ(3),
ADD COLUMN     "stripePrecoAnualId" VARCHAR(80),
ADD COLUMN     "stripePrecoMensalId" VARCHAR(80);

-- AlterTable
ALTER TABLE "Assinatura" ADD COLUMN     "fimDoPeriodo" TIMESTAMPTZ(3),
ADD COLUMN     "statusStripe" VARCHAR(30),
ADD COLUMN     "stripeSubscriptionId" VARCHAR(80);

-- CreateTable
CREATE TABLE "EventoStripe" (
    "id" VARCHAR(255) NOT NULL,
    "tipo" VARCHAR(100) NOT NULL,
    "processadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventoStripe_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuario_stripe_customer_uq" ON "Usuario"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "assinatura_stripe_uq" ON "Assinatura"("stripeSubscriptionId");

