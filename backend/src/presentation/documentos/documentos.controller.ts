import {
  BadRequestException,
  Controller,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';

import { DocumentoFileTypeService } from '../../application/documentos/services/documento-file-type.service';
import { TipoDocumento } from '../../domain/enums';

@ApiTags('Documentos')
@Controller({
  path: 'mpe/documentos',
  version: '1',
})
export class DocumentosController {
  constructor(
    private readonly documentoFileTypeService: DocumentoFileTypeService,
  ) {}

  @Post(':tipo')
  @ApiOperation({
    summary: 'Enviar documento',
    description: 'Recebe um documento identificado pelo tipo.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Tipo de documento inválido ou arquivo não permitido.',
  })
  async enviar(
    @Param('tipo') tipo: string,
    @Req() request: FastifyRequest,
  ) {
    if (!Object.values(TipoDocumento).includes(tipo as TipoDocumento)) {
      throw new BadRequestException('Tipo de documento inválido.');
    }

    if (!request.isMultipart()) {
      throw new BadRequestException(
        'A requisição deve ser multipart/form-data.',
      );
    }

    const parts = request.parts();

    for await (const part of parts) {
      if (part.type !== 'file') {
        continue;
      }

      const buffer = await part.toBuffer();

      const mimeType = await this.documentoFileTypeService.validar(
        buffer,
        part.filename,
      );

      return {
        tipo: tipo as TipoDocumento,
        mimeType,
      };
    }

    throw new BadRequestException('Arquivo não enviado.');
  }
}