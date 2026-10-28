export type UploadPrivadoInput = {
  buffer: Buffer;
  mimeType: string;
  nomeOriginal: string;
};

export type UploadPrivadoOutput = {
  storageKey: string;
};

export type UploadQuarentenaInput = {
  buffer: Buffer;
  mimeType: string;
};

export type UploadQuarentenaOutput = {
  storageKey: string;
};

export type PromoverQuarentenaInput = {
  storageKey: string;
  destinoStorageKey: string;
};

export interface DocumentStoragePort {
  uploadPrivado(
    input: UploadPrivadoInput,
  ): Promise<UploadPrivadoOutput>;

  uploadQuarentena(
    input: UploadQuarentenaInput,
  ): Promise<UploadQuarentenaOutput>;

  promoverQuarentena(
    input: PromoverQuarentenaInput,
  ): Promise<void>;
}