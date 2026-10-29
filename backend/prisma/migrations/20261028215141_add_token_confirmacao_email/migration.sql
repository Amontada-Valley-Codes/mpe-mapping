-- CreateTable
CREATE TABLE "TokenConfirmacaoEmail" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "expiraEm" TIMESTAMPTZ(3) NOT NULL,
    "usadoEm" TIMESTAMPTZ(3),
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TokenConfirmacaoEmail_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "token_confirmacao_email_hash_uq" ON "TokenConfirmacaoEmail"("tokenHash");

-- CreateIndex
CREATE INDEX "token_confirmacao_email_usuario_idx" ON "TokenConfirmacaoEmail"("usuarioId");

-- AddForeignKey
ALTER TABLE "TokenConfirmacaoEmail" ADD CONSTRAINT "TokenConfirmacaoEmail_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
