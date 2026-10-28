import { Injectable } from '@nestjs/common';

import { StatusDocumento, TipoDocumento } from '../../../domain/enums';
import type { DocumentoEntity } from '../../../domain/entities/documento.entity';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import type { DocumentScannerPort } from '../ports/document-scanner.port';
import type { DocumentStoragePort } from '../ports/document-storage.port';
import { DocumentoHashService } from '../services/documento-hash.service';

export type EnviarDocumentoParaQuarentenaInput = {
  usuarioId: string;
  tipo: TipoDocumento;
  nomeOriginal: string;
  mimeType: string;
  buffer: Buffer;
};

@Injectable()
export class EnviarDocumentoParaQuarentenaUseCase {
  constructor(
    private readonly unitOfWork: UnitOfWork,
    private readonly documentStorage: DocumentStoragePort,
    private readonly documentScanner: DocumentScannerPort,
    private readonly documentoHashService: DocumentoHashService,
  ) {}

  async execute(
    input: EnviarDocumentoParaQuarentenaInput,
  ): Promise<DocumentoEntity> {
    return this.unitOfWork.executar(async (repositorios) => {
      const empresa = await repositorios.empresas.buscarPorUsuarioId(
        input.usuarioId,
      );

      if (!empresa) {
        throw new Error('Empresa não encontrada para o usuário.');
      }

      const sha256 = this.documentoHashService.calcularSha256(
        input.buffer,
      );

      const upload = await this.documentStorage.uploadQuarentena({
        buffer: input.buffer,
        mimeType: input.mimeType,
      });

      const resultadoScan = await this.documentScanner.verificar(
        input.buffer,
      );

      const status = resultadoScan.seguro
        ? StatusDocumento.VALIDADO
        : StatusDocumento.REJEITADO;

      const documentoAtual = await repositorios.documentos.buscarAtualPorTipo(
        empresa.id,
        input.tipo,
      );

      if (documentoAtual) {
        await repositorios.documentos.marcarComoNaoAtual(
          documentoAtual.id,
        );
      }

      const versao = documentoAtual
        ? documentoAtual.versao + 1
        : 1;

      const documento = await repositorios.documentos.criar({
        empresaId: empresa.id,
        tipo: input.tipo,
        storageKey: upload.storageKey,
        nomeOriginal: input.nomeOriginal,
        mimeType: input.mimeType,
        tamanhoBytes: input.buffer.length,
        sha256,
        versao,
        atual: true,
      });

      return repositorios.documentos.atualizarStatus(
        documento.id,
        status,
      );
    });
  }
}