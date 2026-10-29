import { Injectable } from '@nestjs/common';

export type ConfiancaPagina = {
  numeroPagina: number;
  confianca: number;
};

@Injectable()
export class DocumentoConfiancaService {
  montar(
    resultados: ConfiancaPagina[],
  ): ConfiancaPagina[] {
    return resultados.map((resultado) => ({
      numeroPagina: resultado.numeroPagina,
      confianca: resultado.confianca,
    }));
  }
}