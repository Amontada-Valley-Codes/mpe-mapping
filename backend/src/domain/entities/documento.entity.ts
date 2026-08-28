import {
  StatusDocumento,
  TipoDocumento,
} from "../enums";

export type DocumentoEntity = {
  id: string;
  empresaId: string;

  tipo: TipoDocumento;
  versao: number;
  atual: boolean;

  storageKey: string;
  nomeOriginal: string;
  mimeType: string;
  tamanhoBytes: number;
  sha256: string;

  status: StatusDocumento;

  criadoEm: Date;
  atualizadoEm: Date;
  substituidoEm: Date | null;
};