import { Module } from '@nestjs/common';
import { Queue } from 'bullmq';

import { UNIT_OF_WORK } from '../../application/auth/auth.tokens';
import {
  DOCUMENT_SCANNER,
  DOCUMENT_STORAGE,
  FILA_PROCESSAMENTO_DOCUMENTO,
  OCR_PROVIDER,
  PROCESSAMENTO_DOCUMENTO_CONFIG,
} from '../../application/documentos/documentos.tokens';
import { DocumentoConfiancaService } from '../../application/documentos/services/documento-confianca.service';
import { DocumentoFileTypeService } from '../../application/documentos/services/documento-file-type.service';
import { DocumentoHashService } from '../../application/documentos/services/documento-hash.service';
import { DocumentoLegibilidadeService } from '../../application/documentos/services/documento-legibilidade.service';
import { DocumentoPaginaOcrService } from '../../application/documentos/services/documento-pagina-ocr.service';
import { DocumentoPdfService } from '../../application/documentos/services/documento-pdf.service';
import { DocumentoPreparadorImagemService } from '../../application/documentos/services/documento-preparador-imagem.service';
import { DocumentoRenderizadorPdfService } from '../../application/documentos/services/documento-renderizador-pdf.service';
import { DocumentoTextoPdfService } from '../../application/documentos/services/documento-texto-pdf.service';
import { DocumentoTimeoutService } from '../../application/documentos/services/documento-timeout.service';
import { GerarUrlAssinadaDocumentoUseCase } from '../../application/documentos/use-cases/gerar-url-assinada-documento.use-case';
import { ConsultarProcessamentoDocumentoUseCase } from '../../application/documentos/use-cases/consultar-processamento-documento.use-case';
import {
  ProcessarDocumentoUseCase,
  type ProcessamentoDocumentoConfig,
} from '../../application/documentos/use-cases/processar-documento.use-case';
import { ReceberDocumentoUseCase } from '../../application/documentos/use-cases/receber-documento.use-case';
import { ReenfileirarProcessamentosPendentesUseCase } from '../../application/documentos/use-cases/reenfileirar-processamentos-pendentes.use-case';
import { loadEnv } from '../../config/env';
import { PrismaModule } from '../../infrastructure/database/prisma/prisma.module';
import { PrismaUnitOfWork } from '../../infrastructure/database/prisma/prisma-unit-of-work';
import { ArmazenamentoNaoConfiguradoProvider } from '../../infrastructure/providers/armazenamento-nao-configurado.provider';
import { CloudinaryProvider } from '../../infrastructure/providers/cloudinary.provider';
import { ScannerBasicoProvider } from '../../infrastructure/providers/scanner-basico.provider';
import { TesseractOcrProvider } from '../../infrastructure/providers/tesseract-ocr.provider';
import {
  BullmqFilaProcessamentoDocumento,
  FilaProcessamentoNaoConfigurada,
} from '../../infrastructure/queue/bullmq-fila-processamento-documento';
import { NOME_FILA_DOCUMENTOS } from '../../infrastructure/queue/documentos-queue.config';
import { criarOpcoesRedis } from '../../infrastructure/queue/redis.config';

const env = loadEnv();

const cloudinaryConfigurado =
  !!env.CLOUDINARY_CLOUD_NAME &&
  !!env.CLOUDINARY_API_KEY &&
  !!env.CLOUDINARY_API_SECRET;

const TAMANHO_MAXIMO_ARQUIVO_BYTES = 10 * 1024 * 1024;

/**
 * Tudo o que a API e o worker compartilham sobre documentos: armazenamento,
 * serviços de leitura/OCR, fila e casos de uso. Não tem controllers, por isso o
 * worker pode importá-lo sem subir rotas HTTP.
 */
@Module({
  imports: [PrismaModule],

  providers: [
    { provide: UNIT_OF_WORK, useExisting: PrismaUnitOfWork },

    DocumentoFileTypeService,
    DocumentoHashService,
    DocumentoTextoPdfService,
    DocumentoPaginaOcrService,
    DocumentoRenderizadorPdfService,
    DocumentoPreparadorImagemService,
    DocumentoConfiancaService,
    DocumentoLegibilidadeService,
    DocumentoTimeoutService,
    TesseractOcrProvider,

    { provide: OCR_PROVIDER, useExisting: TesseractOcrProvider },

    {
      provide: DocumentoPdfService,
      useFactory: () => new DocumentoPdfService(env.DOCUMENTO_PDF_MAX_PAGES),
    },

    // Verificação mínima até existir antivírus real: troque aqui pelo scanner definitivo.
    { provide: DOCUMENT_SCANNER, useClass: ScannerBasicoProvider },

    {
      provide: PROCESSAMENTO_DOCUMENTO_CONFIG,
      useValue: {
        timeoutMs: env.DOCUMENTO_OCR_TIMEOUT_MS,
        tamanhoMaximoBytes: TAMANHO_MAXIMO_ARQUIVO_BYTES,
      } satisfies ProcessamentoDocumentoConfig,
    },

    ...(cloudinaryConfigurado
      ? [
          {
            provide: CloudinaryProvider,
            useFactory: () =>
              new CloudinaryProvider(
                env.CLOUDINARY_CLOUD_NAME!,
                env.CLOUDINARY_API_KEY!,
                env.CLOUDINARY_API_SECRET!,
              ),
          },
          { provide: DOCUMENT_STORAGE, useExisting: CloudinaryProvider },
        ]
      : [
          // Sem Cloudinary a aplicação sobe; só as rotas de documento respondem 503.
          {
            provide: DOCUMENT_STORAGE,
            useClass: ArmazenamentoNaoConfiguradoProvider,
          },
        ]),

    // Sem REDIS_URL o upload continua salvando o documento; ele fica pendente
    // (outbox) até a fila existir. Uma conexão por processo, fechada no shutdown.
    env.REDIS_URL
      ? {
          provide: FILA_PROCESSAMENTO_DOCUMENTO,
          useFactory: () =>
            new BullmqFilaProcessamentoDocumento(
              new Queue(NOME_FILA_DOCUMENTOS, {
                connection: criarOpcoesRedis(env.REDIS_URL!, 'api'),
              }),
              env.DOCUMENTO_OCR_MAX_TENTATIVAS,
            ),
        }
      : {
          provide: FILA_PROCESSAMENTO_DOCUMENTO,
          useClass: FilaProcessamentoNaoConfigurada,
        },

    GerarUrlAssinadaDocumentoUseCase,
    ReceberDocumentoUseCase,
    ProcessarDocumentoUseCase,
    ConsultarProcessamentoDocumentoUseCase,
    ReenfileirarProcessamentosPendentesUseCase,
  ],

  exports: [
    UNIT_OF_WORK,
    DocumentoFileTypeService,
    DocumentoHashService,
    DocumentoPdfService,
    DocumentoTextoPdfService,
    OCR_PROVIDER,
    DOCUMENT_STORAGE,
    FILA_PROCESSAMENTO_DOCUMENTO,
    GerarUrlAssinadaDocumentoUseCase,
    ReceberDocumentoUseCase,
    ProcessarDocumentoUseCase,
    ConsultarProcessamentoDocumentoUseCase,
    ReenfileirarProcessamentosPendentesUseCase,
  ],
})
export class DocumentosProcessamentoModule {}
