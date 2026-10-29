export type ResultadoScanDocumento = {
  seguro: boolean;
};

export interface DocumentScannerPort {
  verificar(buffer: Buffer): Promise<ResultadoScanDocumento>;
}   