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
}