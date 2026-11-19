import { Inject, Injectable, Logger } from '@nestjs/common';

import { AppError } from '../../../common/errors/app-error';
import { todosOsTiposEnviados } from '../../../domain/empresas/documentos-obrigatorios';
import {
  StatusCadastro,
  StatusDocumento,
  TipoDocumento,
} from '../../../domain/enums';
import { RegistroDuplicadoError } from '../../../domain/errors/persistence.errors';
import type {
  RepositoriosTransacionais,
  UnitOfWork,
} from '../../../domain/repositories/unit-of-work';
import { podeTransicionarCadastro } from '../../../domain/transitions/cadastro.transitions';
import { UNIT_OF_WORK } from '../../auth/auth.tokens';
import {
  DOCUMENT_STORAGE,
  FILA_PROCESSAMENTO_DOCUMENTO,
} from '../documentos.tokens';
import type { DocumentStoragePort } from '../ports/document-storage.port';
import type { FilaProcessamentoDocumentoPort } from '../ports/fila-processamento-documento.port';
import { montarJobIdDocumento } from '../processamento/job-id';
import { DocumentoHashService } from '../services/documento-hash.service';
import { DocumentoPdfService } from '../services/documento-pdf.service';

export type ReceberDocumentoInput = {
  usuarioId: string;
  tipo: TipoDocumento;
  nomeOriginal: string;
  mimeType: string;
  buffer: Buffer;
  requestId: string;
};

export type ReceberDocumentoOutput = {
  documentoId: string;
  tipo: TipoDocumento;
  versao: number;
  status: StatusDocumento;
};

/**
 * Recebe o upload e responde sem esperar leitura nem OCR.
 *
 * Consistência entre PostgreSQL e Redis (outbox simplificado): a transação
 * grava o documento e o registro de processamento juntos. O job só é enfileirado
 * depois do commit; se o Redis falhar, o processamento fica com
 * `enfileiradoEm` nulo e o reenfileirador do worker publica depois. O jobId
 * determinístico torna qualquer repetição segura.
 */
@Injectable()
export class ReceberDocumentoUseCase {
  private readonly logger = new Logger(ReceberDocumentoUseCase.name);

  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(DOCUMENT_STORAGE) private readonly storage: DocumentStoragePort,
    @Inject(FILA_PROCESSAMENTO_DOCUMENTO)
    private readonly fila: FilaProcessamentoDocumentoPort,
    private readonly hashService: DocumentoHashService,
    private readonly pdfService: DocumentoPdfService,
  ) {}

  async executar(input: ReceberDocumentoInput): Promise<ReceberDocumentoOutput> {
    const empresa = await this.unitOfWork.executar((repos) =>
      repos.empresas.buscarPorUsuarioId(input.usuarioId),
    );

    if (!empresa) {
      throw new AppError(
        'EMPRESA_NAO_ENCONTRADA',
        404,
        'Empresa não encontrada para o usuário.',
      );
    }

    if (input.mimeType === 'application/pdf') {
      try {
        await this.pdfService.validar(input.buffer);
      } catch (erro) {
        throw new AppError(
          'ARQUIVO_INVALIDO',
          400,
          erro instanceof Error ? erro.message : 'PDF inválido.',
        );
      }
    }

    const sha256 = this.hashService.calcularSha256(input.buffer);

    // Upload fora da transação: rede nunca fica dentro de transação aberta.
    const upload = await this.storage.uploadQuarentena({
      buffer: input.buffer,
      mimeType: input.mimeType,
    });

    const documento = await this.registrar(
      input,
      empresa.id,
      upload.storageKey,
      sha256,
    );

    await this.publicar(documento.id, documento.versao, input.requestId);

    return {
      documentoId: documento.id,
      tipo: documento.tipo,
      versao: documento.versao,
      status: documento.status,
    };
  }

  private async registrar(
    input: ReceberDocumentoInput,
    empresaId: string,
    storageKey: string,
    sha256: string,
  ) {
    try {
      return await this.unitOfWork.executar(async (repos) => {
        const atual = await repos.documentos.buscarAtualPorTipo(
          empresaId,
          input.tipo,
        );

        if (atual) {
          await repos.documentos.marcarComoNaoAtual(atual.id);
        }

        const versao = atual ? atual.versao + 1 : 1;

        const criado = await repos.documentos.criar({
          empresaId,
          tipo: input.tipo,
          storageKey,
          nomeOriginal: input.nomeOriginal,
          mimeType: input.mimeType,
          tamanhoBytes: input.buffer.length,
          sha256,
          versao,
          atual: true,
        });

        // RECEBIDO -> EM_QUARENTENA (responsável: SISTEMA)
        const documento = await repos.documentos.atualizarStatus(
          criado.id,
          StatusDocumento.EM_QUARENTENA,
        );

        await repos.processamentos.criar({
          documentoId: documento.id,
          versao,
          jobId: montarJobIdDocumento(documento.id, versao),
        });

        await this.avancarCadastro(repos, empresaId);

        return documento;
      });
    } catch (erro) {
      if (erro instanceof RegistroDuplicadoError) {
        // Dois uploads simultâneos do mesmo tipo disputaram a mesma versão.
        throw new AppError(
          'UPLOAD_CONCORRENTE',
          409,
          'Já existe um envio em andamento para este documento. Tente novamente.',
        );
      }

      throw erro;
    }
  }

  /**
   * Primeiro envio completo (os tipos obrigatórios) ou reenvio depois de uma
   * solicitação de correção: o cadastro volta a PROCESSANDO.
   */
  private async avancarCadastro(
    repos: RepositoriosTransacionais,
    empresaId: string,
  ): Promise<void> {
    const empresa = await repos.empresas.buscarPorId(empresaId);

    if (!empresa) {
      return;
    }

    let proximo: StatusCadastro | null = null;
    let responsavel: 'SISTEMA' | 'MPE' = 'SISTEMA';

    if (empresa.statusCadastro === StatusCadastro.CORRECAO_NECESSARIA) {
      proximo = StatusCadastro.PROCESSANDO;
      responsavel = 'MPE';
    } else if (empresa.statusCadastro === StatusCadastro.DOCUMENTOS_PENDENTES) {
      const atuais = (await repos.documentos.listarPorEmpresa(empresaId)).filter(
        (documento) => documento.atual,
      );

      if (todosOsTiposEnviados(atuais)) {
        proximo = StatusCadastro.PROCESSANDO;
      }
    }

    if (
      proximo &&
      podeTransicionarCadastro(empresa.statusCadastro, proximo, responsavel)
    ) {
      await repos.empresas.transicionarStatus({
        id: empresaId,
        de: [empresa.statusCadastro],
        para: proximo,
      });
    }
  }

  private async publicar(
    documentoId: string,
    versao: number,
    requestId: string,
  ): Promise<void> {
    try {
      await this.fila.enfileirar({ documentoId, versao, requestId });

      await this.unitOfWork.executar((repos) =>
        repos.processamentos.marcarEnfileirado(documentoId, new Date()),
      );
    } catch (erro) {
      // O documento já está salvo e o reenfileirador cuida dele: o upload não falha.
      this.logger.warn(
        JSON.stringify({
          evento: 'enfileiramento_adiado',
          documentoId,
          versao,
          requestId,
          motivo: erro instanceof Error ? erro.name : 'desconhecido',
        }),
      );
    }
  }
}
