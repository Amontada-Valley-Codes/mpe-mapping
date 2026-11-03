import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';

import { GerarUrlAssinadaDocumentoUseCase } from '../../application/documentos/use-cases/gerar-url-assinada-documento.use-case';
import { Perfil } from '../../domain/enums';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import { DocumentoParamsDto } from './dtos/cadastro-params.dto';

@ApiTags('Admin - Documentos')
@Controller('admin/documentos')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Perfil.ADMIN)
export class AdminDocumentosController {
  constructor(
    private readonly gerarUrlAssinadaDocumentoUseCase: GerarUrlAssinadaDocumentoUseCase,
  ) {}

  @Get(':documentoId/url')
  @ApiOperation({
    summary: 'Gerar URL temporária para visualizar um documento',
    description:
      'URL assinada e privada com expiração curta. A emissão é registrada na auditoria. A chave de armazenamento nunca é devolvida.',
  })
  @ApiResponse({ status: 200, description: 'URL temporária gerada.' })
  @ApiResponse({ status: 401, description: 'Usuário não autenticado.' })
  @ApiResponse({ status: 403, description: 'Usuário não é administrador.' })
  @ApiResponse({ status: 404, description: 'Documento não encontrado.' })
  @ApiResponse({
    status: 503,
    description: 'Armazenamento de documentos indisponível.',
  })
  async gerarUrl(
    @Param() params: DocumentoParamsDto,
    @Req() request: FastifyRequest,
  ) {
    return this.gerarUrlAssinadaDocumentoUseCase.executar({
      documentoId: params.documentoId,
      usuarioId: request.user.id,
      requestId: request.id,
    });
  }
}
