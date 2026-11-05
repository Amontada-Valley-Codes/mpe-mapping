-- AlterTable
ALTER TABLE "DecisaoCadastro" ADD COLUMN     "tipoDocumento" "tipo_documento";

-- CreateTable
CREATE TABLE "NotificacaoCadastro" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "decisaoId" TEXT NOT NULL,
    "tipo" "tipo_decisao_cadastro" NOT NULL,
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "ultimoErro" VARCHAR(80),
    "enviadoEm" TIMESTAMPTZ(3),
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificacaoCadastro_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "notificacao_cadastro_decisao_uq" ON "NotificacaoCadastro"("decisaoId");

-- CreateIndex
CREATE INDEX "notificacao_cadastro_pendente_idx" ON "NotificacaoCadastro"("enviadoEm", "criadoEm");

-- AddForeignKey
ALTER TABLE "NotificacaoCadastro" ADD CONSTRAINT "NotificacaoCadastro_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificacaoCadastro" ADD CONSTRAINT "NotificacaoCadastro_decisaoId_fkey" FOREIGN KEY ("decisaoId") REFERENCES "DecisaoCadastro"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

