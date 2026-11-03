import type { TipoFalhaProcessamento } from '../../../domain/entities/processamento-documento.entity';

/**
 * Falha com tipo e código já definidos. O código é seguro para log e para
 * mostrar ao usuário: nunca carrega texto do documento.
 */
export class ErroProcessamentoDocumento extends Error {
  constructor(
    public readonly tipo: TipoFalhaProcessamento,
    public readonly codigo: string,
    mensagem?: string,
  ) {
    super(mensagem ?? codigo);
    this.name = 'ErroProcessamentoDocumento';
  }
}

export class ArquivoNaoEncontradoError extends Error {
  constructor() {
    super('Arquivo não encontrado no armazenamento.');
    this.name = 'ArquivoNaoEncontradoError';
  }
}

export class ArquivoGrandeDemaisError extends Error {
  constructor() {
    super('Arquivo maior que o limite permitido.');
    this.name = 'ArquivoGrandeDemaisError';
  }
}

export class FilaIndisponivelError extends Error {
  constructor() {
    super('Fila de processamento indisponível.');
    this.name = 'FilaIndisponivelError';
  }
}

/**
 * Lançada pelo orquestrador quando uma execução falha. `encerrada` indica que
 * não haverá nova tentativa (falha definitiva ou tentativas esgotadas); o
 * worker usa isso para decidir entre repetir e desistir.
 */
export class FalhaProcessamentoDocumento extends Error {
  constructor(
    public readonly classificacao: {
      tipo: TipoFalhaProcessamento;
      codigo: string;
    },
    public readonly encerrada: boolean,
    public readonly causa: unknown,
  ) {
    super(classificacao.codigo);
    this.name = 'FalhaProcessamentoDocumento';
  }
}
