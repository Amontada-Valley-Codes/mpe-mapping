import { Injectable } from '@nestjs/common';

@Injectable()
export class DocumentoLegibilidadeService {
  ehIlegivel(texto: string): boolean {
    return texto.trim().length === 0;
  }
}
