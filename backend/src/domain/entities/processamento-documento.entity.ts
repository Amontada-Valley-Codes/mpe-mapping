export type TipoFalhaProcessamento = 'TEMPORARIA' | 'DEFINITIVA';

export type OrigemTextoPagina = 'TEXTO_NATIVO' | 'OCR';

export type ProcessamentoDocumentoEntity = {
  id: string;
  documentoId: string;
  versao: number;
  jobId: string;
  tentativas: number;

  enfileiradoEm: Date | null;
  iniciadoEm: Date | null;
  concluidoEm: Date | null;

  tipoFalha: TipoFalhaProcessamento | null;
  erroCodigo: string | null;

  criadoEm: Date;
  atualizadoEm: Date;
};

export type PaginaProcessadaEntity = {
  numeroPagina: number;
  origem: OrigemTextoPagina;
  texto: string;
  confianca: number | null;
};
