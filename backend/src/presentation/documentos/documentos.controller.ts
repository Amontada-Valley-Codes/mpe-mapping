import {
  BadRequestException,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';

import { DocumentoFileTypeService } from '../../application/documentos/services/documento-file-type.service';
import { ConsultarProcessamentoDocumentoUseCase } from '../../application/documentos/use-cases/consultar-processamento-documento.use-case';
import { GerarUrlAssinadaDocumentoUseCase } from '../../application/documentos/use-cases/gerar-url-assinada-documento.use-case';
import { ReceberDocumentoUseCase } from '../../application/documentos/use-cases/receber-documento.use-case';
import { AppError } from '../../common/errors/app-error';
import { Perfil, TipoDocumento } from '../../domain/enums';
import { PermitirSessaoCadastro } from '../../infrastructure/auth/decorators/permitir-sessao-cadastro.decorator';
import { CheckOwnership } from '../../infrastructure/auth/decorators/check-ownership.decorator';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { OwnershipGuard } from '../../infrastructure/auth/guards/ownership.guard';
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
    private readonly receberDocumentoUseCase: ReceberDocumentoUseCase,
    private readonly consultarProcessamentoUseCase: ConsultarProcessamentoDocumentoUseCase,
  ) {}

  @Post(':tipo')
  @HttpCode(202)
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Perfil.MPE)
  // O envio dos documentos faz parte do cadastro, que usa sessão limitada.
  @PermitirSessaoCadastro()
  @ApiOperation({
    summary: 'Enviar documento',
    description:
      'Recebe o documento, guarda em quarentena e agenda a leitura. Responde sem esperar o OCR; acompanhe pelo endpoint de processamento.',
  })
  @ApiResponse({
    status: 202,
    description: 'Documento recebido e agendado para processamento.',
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

      let mimeType: string;

      try {
        mimeType = await this.documentoFileTypeService.validar(
          buffer,
          part.filename,
        );
      } catch (erro) {
        throw new AppError(
          'ARQUIVO_INVALIDO',
          400,
          erro instanceof Error ? erro.message : 'Arquivo inválido.',
        );
      }

      return this.receberDocumentoUseCase.executar({
        usuarioId: request.user.id,
        tipo: tipo as TipoDocumento,
        nomeOriginal: part.filename,
        mimeType,
        buffer,
        requestId: request.id,
      });
    }

    throw new BadRequestException('Arquivo não enviado.');
  }

  @Get(':id/processamento')
  @UseGuards(AuthGuard, RolesGuard, OwnershipGuard)
  @Roles(Perfil.ADMIN, Perfil.GESTOR, Perfil.MPE)
  @CheckOwnership('documento')
  // Durante o cadastro a sessão é limitada; o acompanhamento faz parte dele.
  @PermitirSessaoCadastro()
  @ApiOperation({
    summary: 'Consultar o processamento de um documento',
    description:
      'Informa em que etapa está a leitura do documento. A empresa só enxerga os próprios documentos.',
  })
  @ApiResponse({ status: 200, description: 'Estado do processamento.' })
  @ApiResponse({ status: 401, description: 'Não autenticado.' })
  @ApiResponse({
    status: 403,
    description: 'O documento pertence a outra empresa.',
  })
  @ApiResponse({ status: 404, description: 'Documento não encontrado.' })
  async consultarProcessamento(
    @Param('id') id: string,
    @Req() request: FastifyRequest,
  ) {
    return this.consultarProcessamentoUseCase.executar({
      documentoId: id,
      usuarioId: request.user.id,
      perfil: request.user.perfil,
    });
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