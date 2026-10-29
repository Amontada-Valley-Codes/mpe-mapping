-- CreateEnum
CREATE TYPE "frequencia_alerta" AS ENUM ('DIARIA', 'SEMANAL');

-- CreateEnum
CREATE TYPE "tipo_alerta" AS ENUM ('PRAZO_3_DIAS', 'PRAZO_1_DIA', 'RESUMO');

-- CreateEnum
CREATE TYPE "status_envio_alerta" AS ENUM ('ENVIADO', 'FALHOU');

-- CreateTable
CREATE TABLE "PreferenciaAlerta" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT false,
    "frequencia" "frequencia_alerta" NOT NULL DEFAULT 'DIARIA',
    "ultimoResumoEm" TIMESTAMPTZ(3),
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PreferenciaAlerta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OportunidadeAcompanhada" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "numeroControlePncp" VARCHAR(60) NOT NULL,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OportunidadeAcompanhada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EnvioAlerta" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "tipo" "tipo_alerta" NOT NULL,
    "chave" VARCHAR(120) NOT NULL,
    "status" "status_envio_alerta" NOT NULL,
    "tentativas" INTEGER NOT NULL DEFAULT 1,
    "erro" VARCHAR(300),
    "enviadoEm" TIMESTAMPTZ(3),
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EnvioAlerta_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "preferencia_alerta_empresa_uq" ON "PreferenciaAlerta"("empresaId");

-- CreateIndex
CREATE INDEX "preferencia_alerta_ativo_idx" ON "PreferenciaAlerta"("ativo");

-- CreateIndex
CREATE INDEX "acompanhada_empresa_data_idx" ON "OportunidadeAcompanhada"("empresaId", "criadoEm");

-- CreateIndex
CREATE UNIQUE INDEX "acompanhada_empresa_oportunidade_uq" ON "OportunidadeAcompanhada"("empresaId", "numeroControlePncp");

-- CreateIndex
CREATE INDEX "envio_alerta_empresa_data_idx" ON "EnvioAlerta"("empresaId", "criadoEm");

-- CreateIndex
CREATE UNIQUE INDEX "envio_alerta_empresa_chave_uq" ON "EnvioAlerta"("empresaId", "chave");

-- AddForeignKey
ALTER TABLE "PreferenciaAlerta" ADD CONSTRAINT "PreferenciaAlerta_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OportunidadeAcompanhada" ADD CONSTRAINT "OportunidadeAcompanhada_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnvioAlerta" ADD CONSTRAINT "EnvioAlerta_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
