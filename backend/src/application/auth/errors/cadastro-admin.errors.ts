import { AppError } from '../../../common/errors/app-error';
import type { StatusCadastro } from '../../../domain/enums';

export class CadastroNaoEncontradoAdminError extends AppError {
  constructor() {
    super('CADASTRO_NAO_ENCONTRADO', 404, 'Cadastro não encontrado.');
    this.name = 'CadastroNaoEncontradoAdminError';
  }
}

export class TransicaoCadastroInvalidaError extends AppError {
  constructor(statusAtual: StatusCadastro) {
    super(
      'TRANSICAO_CADASTRO_INVALIDA',
      409,
      'O cadastro não está em um estado que permita esta decisão.',
      { statusAtual },
    );
    this.name = 'TransicaoCadastroInvalidaError';
  }
}

/** Outra decisão foi gravada entre a leitura e a escrita do mesmo cadastro. */
export class DecisaoConcorrenteError extends AppError {
  constructor() {
    super(
      'DECISAO_CONCORRENTE',
      409,
      'Outra decisão foi registrada para este cadastro. Atualize a tela e tente novamente.',
    );
    this.name = 'DecisaoConcorrenteError';
  }
}

export type PendenciaDocumento = {
  tipo: string;
  situacao: string;
};

export class DocumentosObrigatoriosPendentesError extends AppError {
  constructor(pendencias: PendenciaDocumento[]) {
    super(
      'DOCUMENTOS_OBRIGATORIOS_PENDENTES',
      422,
      'Os quatro documentos obrigatórios precisam estar presentes e lidos para aprovar o cadastro.',
      // Formato aceito pelo filtro global: lista de { field, message }.
      pendencias.map((pendencia) => ({
        field: pendencia.tipo,
        message:
          pendencia.situacao === 'AUSENTE'
            ? 'Documento não enviado.'
            : `Documento ainda não está lido (${pendencia.situacao}).`,
      })),
    );
    this.name = 'DocumentosObrigatoriosPendentesError';
  }
}

export class MotivoObrigatorioError extends AppError {
  constructor() {
    super('MOTIVO_OBRIGATORIO', 400, 'Informe o motivo da decisão.');
    this.name = 'MotivoObrigatorioError';
  }
}
