import { Injectable } from '@nestjs/common';
import FileType from 'file-type';
import { extname } from 'node:path';

const TIPOS_PERMITIDOS = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

const EXTENSAO_PARA_MIME = new Map([
  ['.pdf', 'application/pdf'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
]);

@Injectable()
export class DocumentoFileTypeService {
  async detectar(buffer: Buffer): Promise<string | undefined> {
    const resultado = await FileType.fromBuffer(buffer);

    return resultado?.mime;
  }

  async validar(
    buffer: Buffer,
    nomeOriginal: string,
  ): Promise<string> {
    const mimeType = await this.detectar(buffer);

    if (!mimeType || !TIPOS_PERMITIDOS.has(mimeType)) {
      throw new Error('Tipo de arquivo não permitido.');
    }

    const extensao = extname(nomeOriginal).toLowerCase();
    const mimeEsperado = EXTENSAO_PARA_MIME.get(extensao);

    if (!mimeEsperado || mimeType !== mimeEsperado) {
      throw new Error('Tipo de arquivo não corresponde à extensão.');
    }

    return mimeType;
  }
}