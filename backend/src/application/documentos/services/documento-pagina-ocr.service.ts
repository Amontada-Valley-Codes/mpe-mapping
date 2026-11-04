import { Injectable } from '@nestjs/common';

export type PaginaOcrResult = {
  numeroPagina: number;
  precisaOcr: boolean;
};

@Injectable()
export class DocumentoPaginaOcrService {
  identificar(paginas: string[]): PaginaOcrResult[] {
    return paginas.map((texto, indice) => ({
      numeroPagina: indice + 1,
      precisaOcr: texto.trim().length === 0,
    }));
  }
}
