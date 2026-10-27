export type UploadPrivadoInput = {
  buffer: Buffer;
  mimeType: string;
  nomeOriginal: string;
};

export type UploadPrivadoOutput = {
  storageKey: string;
};

export interface DocumentStoragePort {
  uploadPrivado(input: UploadPrivadoInput): Promise<UploadPrivadoOutput>;
}