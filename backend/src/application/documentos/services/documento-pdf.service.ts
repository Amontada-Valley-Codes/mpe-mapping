import { Injectable } from '@nestjs/common';
import { PDFDocument } from 'pdf-lib';

@Injectable()
export class DocumentoPdfService {
  constructor(private readonly maximoPaginas = 100) {}

  async validar(buffer: Buffer): Promise<number> {
    try {
      const pdf = await PDFDocument.load(buffer, {
        ignoreEncryption: false,
      });

      const quantidadePaginas = pdf.getPageCount();

      if (quantidadePaginas === 0) {
        throw new Error('PDF não possui páginas.');
      }

      if (quantidadePaginas > this.maximoPaginas) {
        throw new Error(
          `PDF excede o limite de ${this.maximoPaginas} páginas.`,
        );
      }

      return quantidadePaginas;
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.startsWith('PDF excede o limite de')
      ) {
        throw error;
      }

      throw new Error(
        'PDF inválido, corrompido ou protegido por senha.',
      );
    }
  }
}