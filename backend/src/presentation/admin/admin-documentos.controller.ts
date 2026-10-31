import {
    Controller,
    Get,
    Param,
    Req,
    UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';

import { GerarUrlAssinadaDocumentoUseCase } from '../../application/documentos/use-cases/gerar-url-assinada-documento.use-case';
import { Perfil } from '../../domain/enums';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';

@ApiTags('Admin - Documentos')
@Controller('admin/documentos')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Perfil.ADMIN)
export class AdminDocumentosController {
    constructor(
        private readonly gerarUrlAssinadaDocumentoUseCase: GerarUrlAssinadaDocumentoUseCase,
    ) { }

    @Get(':id/url')
    @ApiOperation({
        summary: 'Gerar URL temporária para visualizar documento',
        description:
            'Gera uma URL assinada e temporária para visualização administrativa de um documento.',
    })
    @ApiResponse({
        status: 200,
        description: 'URL temporária gerada com sucesso.',
    })
    @ApiResponse({
        status: 401,
        description: 'Usuário não autenticado.',
    })
    @ApiResponse({
        status: 403,
        description: 'Usuário não possui permissão de administrador.',
    })
    @ApiResponse({
        status: 404,
        description: 'Documento não encontrado.',
    })
    async gerarUrl(
        @Param('id') documentoId: string,
        @Req() request: FastifyRequest,
    ) {
        return this.gerarUrlAssinadaDocumentoUseCase.executar({
            documentoId,
            usuarioId: request.user.id,
            requestId: request.id,
        });
    }
}