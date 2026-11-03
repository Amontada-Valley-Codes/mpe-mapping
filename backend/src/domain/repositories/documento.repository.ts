import {
  StatusDocumento,
  TipoDocumento,
} from "../enums";

import type { DocumentoEntity } from "../entities/documento.entity";

export type CriarDocumentoInput = {
  empresaId: string;
  tipo: TipoDocumento;

  storageKey: string;
  nomeOriginal: string;
  mimeType: string;
  tamanhoBytes: number;
  sha256: string;

  versao?: number;
  atual?: boolean;
};

export interface DocumentoRepository {
  buscarPorId(id: string): Promise<DocumentoEntity | null>;

  buscarAtualPorTipo(
    empresaId: string,
    tipo: TipoDocumento,
  ): Promise<DocumentoEntity | null>;

  listarPorEmpresa(
    empresaId: string,
  ): Promise<DocumentoEntity[]>;

  criar(
    input: CriarDocumentoInput,
  ): Promise<DocumentoEntity>;

  atualizarStatus(
    id: string,
    status: StatusDocumento,
  ): Promise<DocumentoEntity>;

  marcarComoNaoAtual(
    id: string,
  ): Promise<void>;

  /**
   * Transição atômica e condicional: só altera se o documento ainda estiver
   * na versão informada, for a versão atual e estiver em um dos estados `de`.
   * Devolve false quando nada foi alterado (versão antiga, outro worker já
   * avançou, etc.), o que permite descartar resultados obsoletos.
   */
  transicionarStatus(input: {
    id: string;
    versao: number;
    de: readonly StatusDocumento[];
    para: StatusDocumento;
  }): Promise<boolean>;

  /** Usado quando o arquivo sai da quarentena para a área definitiva. */
  atualizarStorageKey(
    id: string,
    storageKey: string,
  ): Promise<void>;
}