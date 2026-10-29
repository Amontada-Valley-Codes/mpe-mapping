import { Injectable } from '@nestjs/common';
import sharp from 'sharp';

@Injectable()
export class DocumentoPreparadorImagemService {
  async preparar(buffer: Buffer): Promise<Buffer> {
    return sharp(buffer)
      .rotate()
      .linear(1.1, -10)
      .png()
      .toBuffer();
  }
}