import type {
  DocumentScannerPort,
  ResultadoScanDocumento,
} from '../../application/documentos/ports/document-scanner.port';

export class FakeDocumentScanner implements DocumentScannerPort {
  constructor(
    private readonly resultado: ResultadoScanDocumento = {
      seguro: true,
    },
  ) {}

  async verificar(
    _buffer: Buffer,
  ): Promise<ResultadoScanDocumento> {
    return this.resultado;
  }
}