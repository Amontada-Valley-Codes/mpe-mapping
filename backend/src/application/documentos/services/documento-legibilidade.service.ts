import { Injectable } from '@nestjs/common';

@Injectable()
export class DocumentoLegibilidadeService {
  ehIlegivel(texto: string): boolean {
    return texto.trim().length === 0;
  }

  /**
   * O cartão CNPJ só serve se o número da empresa aparece no texto lido
   * (com ou sem pontos, barra e traço).
   */
  temCnpj(texto: string, cnpj: string): boolean {
    return texto.replace(/[.\/\-\s]/g, '').includes(cnpj.replace(/\D/g, ''));
  }
}
