import { Inject, Injectable } from '@nestjs/common';

import type { DocumentoEntity } from '../../../domain/entities/documento.entity';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { loadEnv } from '../../../config/env';
import type { DocumentStoragePort } from '../ports/document-storage.port';
import { DOCUMENT_STORAGE } from '../documentos.tokens';
import { UNIT_OF_WORK } from '../../auth/auth.tokens';

export type GerarUrlAssinadaDocumentoInput = {
    documentoId: string;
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
    ) { }

    async executar(
        input: GerarUrlAssinadaDocumentoInput,
    ): Promise<GerarUrlAssinadaDocumentoOutput> {
        return this.unitOfWork.executar(async (repositorios) => {
            const documento: DocumentoEntity | null =
                await repositorios.documentos.buscarPorId(
                    input.documentoId,
                );

            if (!documento) {
                throw new Error('Documento não encontrado.');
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

            return {
                url: resultado.url,
                expiraEmSegundos,
            };
        });
    }
}