-- CreateEnum
CREATE TYPE "perfil" AS ENUM ('ADMIN', 'GESTOR', 'MPE');

-- CreateEnum
CREATE TYPE "status_usuario" AS ENUM ('PENDENTE', 'ATIVO', 'INATIVO', 'BLOQUEADO');

-- CreateEnum
CREATE TYPE "status_cadastro" AS ENUM ('RASCUNHO', 'DOCUMENTOS_PENDENTES', 'PROCESSANDO', 'EM_ANALISE', 'CORRECAO_NECESSARIA', 'APROVADO', 'REJEITADO', 'BLOQUEADO');

-- CreateEnum
CREATE TYPE "tipo_documento" AS ENUM ('CARTAO_CNPJ', 'CONTRATO_SOCIAL', 'COMPROVANTE_ENDERECO', 'DOCUMENTO_SOCIO');

-- CreateEnum
CREATE TYPE "status_documento" AS ENUM ('RECEBIDO', 'EM_QUARENTENA', 'VALIDADO', 'REJEITADO', 'AGUARDANDO_PROCESSAMENTO', 'EXTRAINDO_TEXTO', 'LIDO', 'ILEGIVEL', 'FALHOU');

-- CreateEnum
CREATE TYPE "resultado_conferencia" AS ENUM ('COMPATIVEL', 'DIVERGENTE', 'NAO_ENCONTRADO', 'ILEGIVEL', 'PRECISA_REVISAO');

-- CreateEnum
CREATE TYPE "tipo_decisao_cadastro" AS ENUM ('APROVAR', 'REJEITAR', 'SOLICITAR_CORRECAO', 'BLOQUEAR', 'REATIVAR');

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "nome" VARCHAR(150) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "emailNormalizado" VARCHAR(254) NOT NULL,
    "senhaHash" VARCHAR(255) NOT NULL,
    "perfil" "perfil" NOT NULL,
    "status" "status_usuario" NOT NULL DEFAULT 'PENDENTE',
    "primeiroAcessoPendente" BOOLEAN NOT NULL DEFAULT false,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,
    "inativadoEm" TIMESTAMPTZ(3),

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Empresa" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "cnpj" CHAR(14) NOT NULL,
    "razaoSocial" VARCHAR(255),
    "nomeFantasia" VARCHAR(255),
    "situacaoCadastral" VARCHAR(80),
    "cep" CHAR(8),
    "logradouro" VARCHAR(255),
    "numero" VARCHAR(30),
    "complemento" VARCHAR(120),
    "bairro" VARCHAR(120),
    "municipio" VARCHAR(120),
    "codigoMunicipio" VARCHAR(10),
    "uf" CHAR(2),
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(10,6),
    "statusCadastro" "status_cadastro" NOT NULL DEFAULT 'RASCUNHO',
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,
    "inativadoEm" TIMESTAMPTZ(3),

    CONSTRAINT "Empresa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Documento" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "tipo" "tipo_documento" NOT NULL,
    "versao" INTEGER NOT NULL DEFAULT 1,
    "atual" BOOLEAN NOT NULL DEFAULT true,
    "storageKey" VARCHAR(512) NOT NULL,
    "nomeOriginal" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(100) NOT NULL,
    "tamanhoBytes" INTEGER NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "status" "status_documento" NOT NULL DEFAULT 'RECEBIDO',
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,
    "substituidoEm" TIMESTAMPTZ(3),

    CONSTRAINT "Documento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnaliseDocumento" (
    "id" TEXT NOT NULL,
    "documentoId" TEXT NOT NULL,
    "provedor" VARCHAR(80) NOT NULL,
    "versaoModelo" VARCHAR(80),
    "camposExtraidos" JSONB NOT NULL,
    "confiancaGeral" DOUBLE PRECISION,
    "erroCodigo" VARCHAR(80),
    "processadoEm" TIMESTAMPTZ(3),
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AnaliseDocumento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConsultaCnpj" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "provedor" VARCHAR(80) NOT NULL,
    "dadosNormalizados" JSONB,
    "respostaHash" CHAR(64),
    "sucesso" BOOLEAN NOT NULL,
    "erroCodigo" VARCHAR(80),
    "consultadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConsultaCnpj_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conferencia" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "documentoId" TEXT,
    "campo" VARCHAR(100) NOT NULL,
    "fonteReferencia" VARCHAR(80) NOT NULL,
    "fonteDocumento" VARCHAR(80) NOT NULL,
    "valorReferencia" TEXT,
    "valorExtraido" TEXT,
    "resultado" "resultado_conferencia" NOT NULL,
    "confianca" DOUBLE PRECISION,
    "detalhes" JSONB,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Conferencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sessao" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "refreshTokenHash" VARCHAR(255) NOT NULL,
    "expiraEm" TIMESTAMPTZ(3) NOT NULL,
    "revogadaEm" TIMESTAMPTZ(3),
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Sessao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DecisaoCadastro" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "autorId" TEXT NOT NULL,
    "tipo" "tipo_decisao_cadastro" NOT NULL,
    "statusAnterior" "status_cadastro" NOT NULL,
    "statusNovo" "status_cadastro" NOT NULL,
    "motivo" VARCHAR(500),
    "requestId" VARCHAR(100) NOT NULL,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DecisaoCadastro_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Auditoria" (
    "id" TEXT NOT NULL,
    "autorId" TEXT,
    "acao" VARCHAR(100) NOT NULL,
    "recurso" VARCHAR(80) NOT NULL,
    "recursoId" VARCHAR(40),
    "requestId" VARCHAR(100) NOT NULL,
    "motivo" VARCHAR(500),
    "antes" JSONB,
    "depois" JSONB,
    "metadados" JSONB,
    "criadoEm" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuario_email_normalizado_uq" ON "Usuario"("emailNormalizado");

-- CreateIndex
CREATE INDEX "usuario_perfil_status_idx" ON "Usuario"("perfil", "status");

-- CreateIndex
CREATE UNIQUE INDEX "empresa_usuario_uq" ON "Empresa"("usuarioId");

-- CreateIndex
CREATE UNIQUE INDEX "empresa_cnpj_uq" ON "Empresa"("cnpj");

-- CreateIndex
CREATE INDEX "empresa_status_criacao_idx" ON "Empresa"("statusCadastro", "criadoEm");

-- CreateIndex
CREATE INDEX "empresa_localizacao_idx" ON "Empresa"("uf", "codigoMunicipio");

-- CreateIndex
CREATE UNIQUE INDEX "documento_storage_key_uq" ON "Documento"("storageKey");

-- CreateIndex
CREATE INDEX "documento_empresa_tipo_atual_idx" ON "Documento"("empresaId", "tipo", "atual");

-- CreateIndex
CREATE INDEX "documento_status_criacao_idx" ON "Documento"("status", "criadoEm");

-- CreateIndex
CREATE UNIQUE INDEX "documento_empresa_tipo_versao_uq" ON "Documento"("empresaId", "tipo", "versao");

-- CreateIndex
CREATE UNIQUE INDEX "analise_documento_uq" ON "AnaliseDocumento"("documentoId");

-- CreateIndex
CREATE INDEX "consulta_cnpj_empresa_data_idx" ON "ConsultaCnpj"("empresaId", "consultadoEm");

-- CreateIndex
CREATE INDEX "conferencia_empresa_resultado_idx" ON "Conferencia"("empresaId", "resultado");

-- CreateIndex
CREATE INDEX "conferencia_documento_idx" ON "Conferencia"("documentoId");

-- CreateIndex
CREATE UNIQUE INDEX "sessao_refresh_hash_uq" ON "Sessao"("refreshTokenHash");

-- CreateIndex
CREATE INDEX "sessao_usuario_expiracao_idx" ON "Sessao"("usuarioId", "expiraEm");

-- CreateIndex
CREATE INDEX "decisao_empresa_data_idx" ON "DecisaoCadastro"("empresaId", "criadoEm");

-- CreateIndex
CREATE INDEX "decisao_autor_data_idx" ON "DecisaoCadastro"("autorId", "criadoEm");

-- CreateIndex
CREATE INDEX "auditoria_recurso_data_idx" ON "Auditoria"("recurso", "recursoId", "criadoEm");

-- CreateIndex
CREATE INDEX "auditoria_autor_data_idx" ON "Auditoria"("autorId", "criadoEm");

-- CreateIndex
CREATE INDEX "auditoria_request_id_idx" ON "Auditoria"("requestId");

-- ============================================
-- Constraints de integridade
-- ============================================

-- E-mail deve ser armazenado normalizado:
-- sem espaços nas pontas e em letras minúsculas.
ALTER TABLE "Usuario"
ADD CONSTRAINT "usuario_email_normalizado_ck"
CHECK (
    "emailNormalizado" = LOWER(BTRIM("emailNormalizado"))
    AND "emailNormalizado" <> ''
);

-- CNPJ deve conter exatamente 14 dígitos.
ALTER TABLE "Empresa"
ADD CONSTRAINT "empresa_cnpj_formato_ck"
CHECK (
    "cnpj" ~ '^[0-9]{14}$'
);

-- CEP, quando informado, deve conter exatamente 8 dígitos.
ALTER TABLE "Empresa"
ADD CONSTRAINT "empresa_cep_formato_ck"
CHECK (
    "cep" IS NULL
    OR "cep" ~ '^[0-9]{8}$'
);

-- UF, quando informada, deve possuir duas letras maiúsculas.
ALTER TABLE "Empresa"
ADD CONSTRAINT "empresa_uf_formato_ck"
CHECK (
    "uf" IS NULL
    OR "uf" ~ '^[A-Z]{2}$'
);

-- Latitude válida.
ALTER TABLE "Empresa"
ADD CONSTRAINT "empresa_latitude_intervalo_ck"
CHECK (
    "latitude" IS NULL
    OR ("latitude" >= -90 AND "latitude" <= 90)
);

-- Longitude válida.
ALTER TABLE "Empresa"
ADD CONSTRAINT "empresa_longitude_intervalo_ck"
CHECK (
    "longitude" IS NULL
    OR ("longitude" >= -180 AND "longitude" <= 180)
);

-- Versão do documento deve iniciar em 1.
ALTER TABLE "Documento"
ADD CONSTRAINT "documento_versao_positiva_ck"
CHECK (
    "versao" >= 1
);

-- Documento não pode possuir tamanho zero ou negativo.
ALTER TABLE "Documento"
ADD CONSTRAINT "documento_tamanho_positivo_ck"
CHECK (
    "tamanhoBytes" > 0
);

-- SHA-256 deve possuir exatamente 64 caracteres hexadecimais.
ALTER TABLE "Documento"
ADD CONSTRAINT "documento_sha256_formato_ck"
CHECK (
    "sha256" ~ '^[0-9a-fA-F]{64}$'
);

-- Chave interna de storage não pode ser vazia.
ALTER TABLE "Documento"
ADD CONSTRAINT "documento_storage_key_nao_vazio_ck"
CHECK (
    BTRIM("storageKey") <> ''
);

-- Confiança da análise deve permanecer entre 0 e 1.
ALTER TABLE "AnaliseDocumento"
ADD CONSTRAINT "analise_documento_confianca_intervalo_ck"
CHECK (
    "confiancaGeral" IS NULL
    OR ("confiancaGeral" >= 0 AND "confiancaGeral" <= 1)
);

-- Confiança da conferência deve permanecer entre 0 e 1.
ALTER TABLE "Conferencia"
ADD CONSTRAINT "conferencia_confianca_intervalo_ck"
CHECK (
    "confianca" IS NULL
    OR ("confianca" >= 0 AND "confianca" <= 1)
);

-- ============================================
-- Apenas um documento atual por empresa/tipo
-- ============================================

CREATE UNIQUE INDEX "documento_atual_por_tipo_uq"
ON "Documento" ("empresaId", "tipo")
WHERE "atual" = true;

-- AddForeignKey
ALTER TABLE "Empresa" ADD CONSTRAINT "Empresa_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Documento" ADD CONSTRAINT "Documento_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnaliseDocumento" ADD CONSTRAINT "AnaliseDocumento_documentoId_fkey" FOREIGN KEY ("documentoId") REFERENCES "Documento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsultaCnpj" ADD CONSTRAINT "ConsultaCnpj_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conferencia" ADD CONSTRAINT "Conferencia_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conferencia" ADD CONSTRAINT "Conferencia_documentoId_fkey" FOREIGN KEY ("documentoId") REFERENCES "Documento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Sessao" ADD CONSTRAINT "Sessao_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DecisaoCadastro" ADD CONSTRAINT "DecisaoCadastro_empresaId_fkey" FOREIGN KEY ("empresaId") REFERENCES "Empresa"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DecisaoCadastro" ADD CONSTRAINT "DecisaoCadastro_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Auditoria" ADD CONSTRAINT "Auditoria_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
