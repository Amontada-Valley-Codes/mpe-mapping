export type OcrResult = {
  texto: string;
  confianca: number;
};

export interface OcrProvider {
  extrair(
    imagem: Buffer,
    idioma?: string,
  ): Promise<OcrResult>;
}