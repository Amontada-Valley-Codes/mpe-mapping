import type {
  PaginaProcessadaEntity,
  ProcessamentoDocumentoEntity,
  TipoFalhaProcessamento,
} from '../entities/processamento-documento.entity';

export type CriarProcessamentoInput = {
  documentoId: string;
  versao: number;
  jobId: string;
};

export type SalvarResultadoProcessamentoInput = {
  documentoId: string;
  provedor: string;
  camposExtraidos: Record<string, unknown>;
  confiancaGeral: number | null;
  confiancaPorPagina: { numeroPagina: number; confianca: number }[];
  paginas: PaginaProcessadaEntity[];
  processadoEm: Date;
};

export type FiltroFalhasProcessamento = {
  /** true: só os que não serão mais repetidos (FALHOU ou rejeitados). */
  apenasEncerrados: boolean;
  limite: number;
};

export interface ProcessamentoDocumentoRepository {
  /** Idempotente: se o documento já tem processamento, devolve o existente. */
  criar(
    input: CriarProcessamentoInput,
  ): Promise<ProcessamentoDocumentoEntity>;

  buscarPorDocumentoId(
    documentoId: string,
  ): Promise<ProcessamentoDocumentoEntity | null>;

  marcarEnfileirado(documentoId: string, quando: Date): Promise<void>;

  /** Salva a tentativa em andamento. iniciadoEm só é gravado na primeira vez. */
  registrarTentativa(
    documentoId: string,
    tentativa: number,
    quando: Date,
  ): Promise<void>;

  registrarFalha(
    documentoId: string,
    falha: { tipo: TipoFalhaProcessamento; codigo: string },
  ): Promise<void>;

  /** Marca o fim do processamento e limpa qualquer falha temporária anterior. */
  concluir(documentoId: string, quando: Date): Promise<void>;

  /**
   * Substitui análise e páginas do documento (upsert). Repetir com os mesmos
   * dados não duplica nada.
   */
  salvarResultado(input: SalvarResultadoProcessamentoInput): Promise<void>;

  listarPaginas(documentoId: string): Promise<PaginaProcessadaEntity[]>;

  /**
   * Processamentos com falha registrada, do mais recente para o mais antigo.
   * Serve para localizar e diagnosticar jobs falhos sem depender do Redis.
   */
  listarComFalha(
    filtro: FiltroFalhasProcessamento,
  ): Promise<ProcessamentoDocumentoEntity[]>;

  /** Outbox: processamentos salvos que ainda não entraram na fila. */
  listarPendentesDeEnfileiramento(
    criadosAntesDe: Date,
    limite: number,
  ): Promise<ProcessamentoDocumentoEntity[]>;
}
