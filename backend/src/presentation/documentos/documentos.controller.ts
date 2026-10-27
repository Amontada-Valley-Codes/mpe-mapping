import {
  BadRequestException,
  Controller,
  Param,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { TipoDocumento } from '../../domain/enums';

@ApiTags('Documentos')
@Controller({
  path: 'mpe/documentos',
  version: '1',
})
export class DocumentosController {
  @Post(':tipo')
  @ApiOperation({
    summary: 'Enviar documento',
    description: 'Recebe um documento identificado pelo tipo.',
  })
  @ApiResponse({
    status: 400,
    description: 'Tipo de documento inválido.',
  })
  async enviar(@Param('tipo') tipo: string) {
    if (!Object.values(TipoDocumento).includes(tipo as TipoDocumento)) {
      throw new BadRequestException('Tipo de documento inválido.');
    }

    return {
      tipo: tipo as TipoDocumento,
    };
  }
}