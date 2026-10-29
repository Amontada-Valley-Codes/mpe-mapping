import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';

import { DocumentoFileTypeService } from '../../application/documentos/services/documento-file-type.service';
import { GerarUrlAssinadaDocumentoUseCase } from '../../application/documentos/use-cases/gerar-url-assinada-documento.use-case';
import { Perfil, TipoDocumento } from '../../domain/enums';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';

@ApiTags('Documentos')
@Controller({
  path: 'mpe/documentos',
  version: '1',
})
export class DocumentosController {
  constructor(
    private readonly documentoFileTypeService: DocumentoFileTypeService,
    private readonly gerarUrlAssinadaDocumentoUseCase: GerarUrlAssinadaDocumentoUseCase,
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

  @Get(':documentoId/url-assinada')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Perfil.ADMIN)
  @ApiOperation({
    summary: 'Gerar URL assinada de documento',
    description:
      'Gera uma URL temporária para acesso privado ao documento. Apenas ADMIN pode acessar.',
  })
  @ApiResponse({
    status: 200,
    description: 'URL assinada gerada com sucesso.',
  })
  @ApiResponse({
    status: 403,
    description: 'Acesso permitido somente para ADMIN.',
  })
  @ApiResponse({
    status: 404,
    description: 'Documento não encontrado.',
  })
  async gerarUrlAssinada(
    @Param('documentoId') documentoId: string,
    @Req() request: FastifyRequest,
  ) {
    return this.gerarUrlAssinadaDocumentoUseCase.executar({
      documentoId,
      usuarioId: request.user.id,
      requestId: request.id,
    });
  }
}