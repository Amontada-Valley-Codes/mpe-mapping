import type {
  DocumentScannerPort,
  ResultadoScanDocumento,
} from '../../application/documentos/ports/document-scanner.port';

// Recursos ativos de PDF que um documento cadastral legítimo não usa.
const RECURSOS_ATIVOS_PDF =
  /\/(JavaScript|JS|Launch|EmbeddedFile)(?![A-Za-z0-9])/;

/**
 * Verificação mínima enquanto não há antivírus real integrado (pendência
 * conhecida do Épico 06): recusa PDFs com JavaScript, execução de programas ou
 * arquivos embutidos. Não substitui um antivírus: nomes codificados em hexa
 * (#4A) escapam desta checagem. Trocar por um scanner real via DOCUMENT_SCANNER.
 */
export class ScannerBasicoProvider implements DocumentScannerPort {
  verificar(buffer: Buffer): Promise<ResultadoScanDocumento> {
    const ehPdf = buffer.subarray(0, 1024).includes('%PDF-');

    if (!ehPdf) {
      return Promise.resolve({ seguro: true });
    }

    return Promise.resolve({
      seguro: !RECURSOS_ATIVOS_PDF.test(buffer.toString('latin1')),
    });
  }
}
