import { Inject, Injectable } from '@nestjs/common';

import { AppError } from '../../../common/errors/app-error';
import type { DocumentoEntity } from '../../../domain/entities/documento.entity';
import { Perfil, StatusDocumento, TipoDocumento } from '../../../domain/enums';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { UNIT_OF_WORK } from '../../auth/auth.tokens';
import { mensagemSegura } from '../processamento/classificar-erro';

export type ConsultarProcessamentoDocumentoInput = {
  documentoId: string;
  usuarioId: string;
  perfil: string;
};

/** O que o frontend precisa para acompanhar: nada do BullMQ, nada interno. */
export type ProcessamentoDocumentoView = {
  documentoId: string;
  tipo: TipoDocumento;
  versao: number;
  /** false quando já existe uma versão mais nova do mesmo documento. */
  atual: boolean;
  status: StatusDocumento;
  iniciadoEm: Date | null;
  concluidoEm: Date | null;
  mensagemErro: string | null;
};

const PERFIS_COM_ACESSO_IRRESTRITO = new Set<string>([
  Perfil.ADMIN,
  Perfil.GESTOR,
]);

@Injectable()
export class ConsultarProcessamentoDocumentoUseCase {
  constructor(@Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork) {}

  async executar(
    input: ConsultarProcessamentoDocumentoInput,
  ): Promise<ProcessamentoDocumentoView> {
    return this.unitOfWork.executar(async (repos) => {
      const documento = await repos.documentos.buscarPorId(input.documentoId);

      if (!documento) {
        throw naoEncontrado();
      }

      // Defesa em profundidade: o OwnershipGuard já barra a rota, mas a regra
      // de acesso entre empresas também vale aqui, sem depender do controller.
      if (!PERFIS_COM_ACESSO_IRRESTRITO.has(input.perfil)) {
        const empresa = await repos.empresas.buscarPorUsuarioId(input.usuarioId);

        if (!empresa || empresa.id !== documento.empresaId) {
          // 404, e não 403: não revela que o documento existe em outra empresa.
          throw naoEncontrado();
        }
      }

      const processamento = await repos.processamentos.buscarPorDocumentoId(
        documento.id,
      );

      return {
        documentoId: documento.id,
        tipo: documento.tipo,
        versao: documento.versao,
        atual: documento.atual,
        status: documento.status,
        iniciadoEm: processamento?.iniciadoEm ?? null,
        concluidoEm: processamento?.concluidoEm ?? null,
        mensagemErro: mensagemParaOStatus(
          documento,
          processamento?.erroCodigo ?? null,
        ),
      };
    });
  }
}

function naoEncontrado(): AppError {
  return new AppError(
    'DOCUMENTO_NAO_ENCONTRADO',
    404,
    'Documento não encontrado.',
  );
}

/**
 * Só mostra erro quando o documento terminou mal ou precisa de ação do
 * usuário. Falhas temporárias em andamento não aparecem: ainda vão repetir.
 */
function mensagemParaOStatus(
  documento: DocumentoEntity,
  erroCodigo: string | null,
): string | null {
  switch (documento.status) {
    case StatusDocumento.ILEGIVEL:
      return mensagemSegura('DOCUMENTO_ILEGIVEL');

    case StatusDocumento.REJEITADO:
      return mensagemSegura('ARQUIVO_REJEITADO');

    case StatusDocumento.FALHOU:
      return mensagemSegura(erroCodigo ?? 'ERRO_TRANSITORIO');

    default:
      return null;
  }
}
