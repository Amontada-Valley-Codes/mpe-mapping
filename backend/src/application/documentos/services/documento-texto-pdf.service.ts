import { Injectable } from '@nestjs/common';

export type TextoPdfResult = {
  paginas: string[];
  texto: string;
  quantidadePaginas: number;
};

@Injectable()
export class DocumentoTextoPdfService {
  async extrair(buffer: Buffer): Promise<TextoPdfResult> {
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const task = pdfjsLib.getDocument({
      data: new Uint8Array(buffer),
      stopAtErrors: true,
    });

    const pdf = await task.promise;
    const paginas: string[] = [];

    for (let numero = 1; numero <= pdf.numPages; numero += 1) {
      const page = await pdf.getPage(numero);
      const content = await page.getTextContent();

      const texto = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      paginas.push(texto);
    }

    return {
      paginas,
      texto: paginas.join('\n'),
      quantidadePaginas: pdf.numPages,
    };
  }
}
