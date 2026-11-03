import { Inject, Injectable } from '@nestjs/common';

import {
  AuditAction,
  AuditResource,
} from '../../../domain/audit/audit-event';
import type { DocumentoEntity } from '../../../domain/entities/documento.entity';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { loadEnv } from '../../../config/env';
import { AuditService } from '../../auth/services/audit.service';
import { UNIT_OF_WORK } from '../../auth/auth.tokens';
import { DOCUMENT_STORAGE } from '../documentos.tokens';
import { DocumentoNaoEncontradoError } from '../errors/documento-nao-encontrado.error';
import type { DocumentStoragePort } from '../ports/document-storage.port';

export type GerarUrlAssinadaDocumentoInput = {
  documentoId: string;
  usuarioId: string;
  requestId: string;
};

export type GerarUrlAssinadaDocumentoOutput = {
  url: string;
  expiraEmSegundos: number;
};

@Injectable()
export class GerarUrlAssinadaDocumentoUseCase {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,

    @Inject(DOCUMENT_STORAGE)
    private readonly documentStorage: DocumentStoragePort,
  ) {}

  async executar(
    input: GerarUrlAssinadaDocumentoInput,
  ): Promise<GerarUrlAssinadaDocumentoOutput> {
    return this.unitOfWork.executar(async (repositorios) => {
      const documento: DocumentoEntity | null =
        await repositorios.documentos.buscarPorId(
          input.documentoId,
        );

      if (!documento) {
        throw new DocumentoNaoEncontradoError();
      }

      const env = loadEnv();
      const expiraEmSegundos =
        env.DOCUMENT_SIGNED_URL_EXPIRES_IN_SECONDS;

      const resultado =
        await this.documentStorage.gerarUrlAssinada({
          storageKey: documento.storageKey,
          mimeType: documento.mimeType,
          expiresInSeconds: expiraEmSegundos,
        });

      await new AuditService(repositorios.auditorias).registrar({
        autorId: input.usuarioId,
        acao: AuditAction.DOCUMENTO_VISUALIZADO,
        recurso: AuditResource.DOCUMENTO,
        recursoId: documento.id,
        requestId: input.requestId,
        metadados: {
          empresaId: documento.empresaId,
          tipo: documento.tipo,
          versao: documento.versao,
          expiraEmSegundos,
        },
      });

      return {
        url: resultado.url,
        expiraEmSegundos,
      };
    });
  }
}