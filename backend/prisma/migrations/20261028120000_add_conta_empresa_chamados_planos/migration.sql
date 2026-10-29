-- CreateEnum
CREATE TYPE "FrequenciaAlerta" AS ENUM ('DIARIA', 'SEMANAL', 'DESLIGADA');

-- CreateEnum
CREATE TYPE "StatusChamado" AS ENUM ('ABERTO', 'EM_ANDAMENTO', 'RESOLVIDO');

-- CreateEnum
CREATE TYPE "CodigoPlano" AS ENUM ('GESTOR', 'EMPRESA');

-- CreateEnum
CREATE TYPE "TipoAlteracaoPreco" AS ENUM ('REDUCAO', 'AUMENTO');

-- CreateEnum
CREATE TYPE "StatusGateway" AS ENUM ('CONFIRMADO', 'NAO_CONFIGURADO');

-- CreateTable
CREATE TABLE "OportunidadeAcompanhada" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "oportunidadeId" VARCHAR(120) NOT NULL,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OportunidadeAcompanhada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EtiquetaEmpresa" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "etiqueta" VARCHAR(60) NOT NULL,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EtiquetaEmpresa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PreferenciaAlerta" (
    "usuarioId" TEXT NOT NULL,
    "frequencia" "FrequenciaAlerta" NOT NULL DEFAULT 'DIARIA',
    "aviso3Dias" BOOLEAN NOT NULL DEFAULT true,
    "aviso1Dia" BOOLEAN NOT NULL DEFAULT true,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PreferenciaAlerta_pkey" PRIMARY KEY ("usuarioId")
);

-- CreateTable
CREATE TABLE "Chamado" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "assunto" VARCHAR(150) NOT NULL,
    "status" "StatusChamado" NOT NULL DEFAULT 'ABERTO',
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Chamado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MensagemChamado" (
    "id" TEXT NOT NULL,
    "chamadoId" TEXT NOT NULL,
    "autorId" TEXT NOT NULL,
    "daEquipe" BOOLEAN NOT NULL DEFAULT false,
    "texto" VARCHAR(4000) NOT NULL,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MensagemChamado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Plano" (
    "codigo" "CodigoPlano" NOT NULL,
    "nome" VARCHAR(80) NOT NULL,
    "precoMensal" DECIMAL(10,2) NOT NULL,
    "mercadoPagoPlanoId" VARCHAR(80),
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Plano_pkey" PRIMARY KEY ("codigo")
);

-- CreateTable
CREATE TABLE "AlteracaoPreco" (
    "id" TEXT NOT NULL,
    "planoCodigo" "CodigoPlano" NOT NULL,
    "precoAnterior" DECIMAL(10,2) NOT NULL,
    "precoNovo" DECIMAL(10,2) NOT NULL,
    "tipo" "TipoAlteracaoPreco" NOT NULL,
    "aplicaAssinantesEm" TIMESTAMPTZ(3) NOT NULL,
    "statusGateway" "StatusGateway" NOT NULL,
    "autorId" TEXT NOT NULL,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AlteracaoPreco_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "acompanhada_usuario_oportunidade_uq" ON "OportunidadeAcompanhada"("usuarioId", "oportunidadeId");

-- CreateIndex
CREATE UNIQUE INDEX "etiqueta_usuario_valor_uq" ON "EtiquetaEmpresa"("usuarioId", "etiqueta");

-- CreateIndex
CREATE INDEX "chamado_status_data_idx" ON "Chamado"("status", "atualizadoEm");

-- CreateIndex
CREATE INDEX "chamado_usuario_data_idx" ON "Chamado"("usuarioId", "criadoEm");

-- CreateIndex
CREATE INDEX "mensagem_chamado_data_idx" ON "MensagemChamado"("chamadoId", "criadoEm");

-- CreateIndex
CREATE INDEX "alteracao_preco_plano_data_idx" ON "AlteracaoPreco"("planoCodigo", "criadoEm");

-- AddForeignKey
ALTER TABLE "OportunidadeAcompanhada" ADD CONSTRAINT "OportunidadeAcompanhada_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EtiquetaEmpresa" ADD CONSTRAINT "EtiquetaEmpresa_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PreferenciaAlerta" ADD CONSTRAINT "PreferenciaAlerta_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Chamado" ADD CONSTRAINT "Chamado_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MensagemChamado" ADD CONSTRAINT "MensagemChamado_chamadoId_fkey" FOREIGN KEY ("chamadoId") REFERENCES "Chamado"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MensagemChamado" ADD CONSTRAINT "MensagemChamado_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlteracaoPreco" ADD CONSTRAINT "AlteracaoPreco_planoCodigo_fkey" FOREIGN KEY ("planoCodigo") REFERENCES "Plano"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlteracaoPreco" ADD CONSTRAINT "AlteracaoPreco_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Preços iniciais (os mesmos da landing até aqui).
INSERT INTO "Plano" ("codigo", "nome", "precoMensal", "atualizadoEm") VALUES
    ('GESTOR', 'Gestor Público', 49.90, CURRENT_TIMESTAMP),
    ('EMPRESA', 'Empresa', 29.90, CURRENT_TIMESTAMP)
ON CONFLICT ("codigo") DO NOTHING;
