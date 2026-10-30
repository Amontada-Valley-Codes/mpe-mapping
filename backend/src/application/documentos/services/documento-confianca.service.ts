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

  /**
   * Média simples da confiança das páginas lidas por OCR. Páginas de texto
   * nativo não entram: não há medida de confiança para elas e o domínio não
   * define um valor. Sem nenhuma página de OCR, o resultado é null.
   */
  calcularGeral(resultados: ConfiancaPagina[]): number | null {
    if (resultados.length === 0) {
      return null;
    }

    const soma = resultados.reduce(
      (total, resultado) => total + resultado.confianca,
      0,
    );

    return soma / resultados.length;
  }
}
