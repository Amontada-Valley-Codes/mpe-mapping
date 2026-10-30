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

export type GerarUrlAssinadaInput = {
  storageKey: string;
  mimeType: string;
  expiresInSeconds: number;
};

export type GerarUrlAssinadaOutput = {
  url: string;
};

export type BaixarArquivoInput = {
  storageKey: string;
  mimeType: string;
  /** Interrompe o download se o arquivo passar disso (proteção de memória). */
  tamanhoMaximoBytes: number;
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

  gerarUrlAssinada(
    input: GerarUrlAssinadaInput,
  ): Promise<GerarUrlAssinadaOutput>;

  /**
   * Lê o arquivo privado dentro do servidor (uso do worker). Lança
   * ArquivoNaoEncontradoError se a chave não existir e ArquivoGrandeDemaisError
   * se passar de tamanhoMaximoBytes.
   */
  baixar(input: BaixarArquivoInput): Promise<Buffer>;
}
