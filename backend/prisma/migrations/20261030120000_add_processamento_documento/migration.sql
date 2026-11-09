-- Epico 08: processamento assincrono de documentos. Somente tabelas novas (nada existente e alterado).

-- CreateTable
CREATE TABLE "ProcessamentoDocumento" (
    "id" TEXT NOT NULL,
    "documentoId" TEXT NOT NULL,
    "versao" INTEGER NOT NULL,
    "jobId" VARCHAR(120) NOT NULL,
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "enfileiradoEm" TIMESTAMPTZ(3),
    "iniciadoEm" TIMESTAMPTZ(3),
    "concluidoEm" TIMESTAMPTZ(3),
    "tipoFalha" VARCHAR(20),
    "erroCodigo" VARCHAR(80),
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ProcessamentoDocumento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaginaProcessamentoDocumento" (
    "id" TEXT NOT NULL,
    "processamentoId" TEXT NOT NULL,
    "numeroPagina" INTEGER NOT NULL,
    "origem" VARCHAR(20) NOT NULL,
    "texto" TEXT NOT NULL,
    "confianca" DOUBLE PRECISION,

    CONSTRAINT "PaginaProcessamentoDocumento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "processamento_documento_uq" ON "ProcessamentoDocumento"("documentoId");

-- CreateIndex
CREATE UNIQUE INDEX "processamento_job_id_uq" ON "ProcessamentoDocumento"("jobId");

-- CreateIndex
CREATE INDEX "processamento_pendente_idx" ON "ProcessamentoDocumento"("enfileiradoEm", "criadoEm");

-- CreateIndex
CREATE INDEX "processamento_falha_idx" ON "ProcessamentoDocumento"("tipoFalha", "atualizadoEm");

-- CreateIndex
CREATE UNIQUE INDEX "pagina_processamento_uq" ON "PaginaProcessamentoDocumento"("processamentoId", "numeroPagina");

-- AddForeignKey
ALTER TABLE "ProcessamentoDocumento" ADD CONSTRAINT "ProcessamentoDocumento_documentoId_fkey" FOREIGN KEY ("documentoId") REFERENCES "Documento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaginaProcessamentoDocumento" ADD CONSTRAINT "PaginaProcessamentoDocumento_processamentoId_fkey" FOREIGN KEY ("processamentoId") REFERENCES "ProcessamentoDocumento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

