import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { FastifyReply, FastifyRequest } from 'fastify';

import { ConsultarStatusCadastroMpeUseCase } from '../../application/empresas/consultar-status-cadastro-mpe.use-case';
import { ConfirmarRascunhoMpeUseCase } from '../../application/empresas/confirmar-rascunho-mpe.use-case';
import { IniciarCadastroMpeUseCase } from '../../application/empresas/iniciar-cadastro-mpe.use-case';
import { Perfil } from '../../domain/enums';
import { PermitirSessaoCadastro } from '../../infrastructure/auth/decorators/permitir-sessao-cadastro.decorator';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { gravarCookiesDeSessao } from '../auth/helpers/cookies-auth';
import { IniciarCadastroMpeDto } from './dtos/iniciar-cadastro-mpe.dto';

@ApiTags('MPE')
@Controller({
  path: 'mpe',
  version: '1',
})
export class MpeCadastroController {
  constructor(
    private readonly iniciarCadastroMpeUseCase: IniciarCadastroMpeUseCase,
    private readonly confirmarRascunhoMpeUseCase: ConfirmarRascunhoMpeUseCase,
    private readonly consultarStatusCadastroMpeUseCase: ConsultarStatusCadastroMpeUseCase,
  ) {}

  @Post('cadastro')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Iniciar o cadastro de uma MPE',
    description:
      'Valida o CNPJ, consulta a OpenCNPJ e cria o responsável (PENDENTE) e a empresa em RASCUNHO. Inicia uma sessão limitada ao cadastro por cookies HttpOnly.',
  })
  @ApiResponse({
    status: 201,
    description: 'Cadastro iniciado.',
    schema: {
      example: {
        data: {
          empresaId: 'cm123456789',
          statusCadastro: 'RASCUNHO',
          proximaEtapa: 'CONFIRMAR_DADOS',
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Dados ou CNPJ inválidos.' })
  @ApiResponse({ status: 404, description: 'CNPJ não encontrado.' })
  @ApiResponse({ status: 409, description: 'E-mail ou CNPJ já cadastrado.' })
  @ApiResponse({ status: 429, description: 'Muitas tentativas.' })
  @ApiResponse({
    status: 502,
    description: 'Resposta inválida do serviço externo.',
  })
  @ApiResponse({ status: 503, description: 'Serviço externo indisponível.' })
  @ApiResponse({ status: 504, description: 'Timeout do serviço externo.' })
  async iniciarCadastro(
    @Body() dto: IniciarCadastroMpeDto,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const { sessao, ...resultado } =
      await this.iniciarCadastroMpeUseCase.execute({
        responsavelNome: dto.responsavelNome,
        email: dto.email,
        senha: dto.senha,
        cnpj: dto.cnpj,
        requestId: String(request.id),
      });

    // Os tokens da sessão limitada vão apenas nos cookies HttpOnly.
    gravarCookiesDeSessao(reply, sessao);

    return { data: resultado };
  }

  @Post('cadastro/confirmar')
  @UseGuards(AuthGuard)
  @PermitirSessaoCadastro()
  @ApiOperation({
    summary: 'Confirmar os dados do cadastro (rascunho)',
    description:
      'Confirma os dados preenchidos a partir da consulta do CNPJ e avança o cadastro de RASCUNHO para DOCUMENTOS_PENDENTES. Não aceita edição de dados. Aceita a sessão limitada ao cadastro.',
  })
  @ApiResponse({
    status: 201,
    description: 'Cadastro confirmado.',
    schema: {
      example: {
        data: {
          empresaId: 'cm123456789',
          statusCadastro: 'DOCUMENTOS_PENDENTES',
          proximaEtapa: 'ENVIAR_DOCUMENTOS',
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Usuário não autenticado.' })
  @ApiResponse({ status: 403, description: 'Perfil sem permissão.' })
  @ApiResponse({ status: 404, description: 'Cadastro não encontrado.' })
  @ApiResponse({
    status: 409,
    description: 'O cadastro não está mais em rascunho.',
  })
  async confirmarRascunho(@Req() request: FastifyRequest) {
    if (request.user.perfil !== Perfil.MPE) {
      throw new ForbiddenException(
        'Somente usuários MPE podem confirmar o cadastro.',
      );
    }

    const resultado = await this.confirmarRascunhoMpeUseCase.execute({
      usuarioId: request.user.id,
      requestId: String(request.id),
    });

    return { data: resultado };
  }

  @Get('cadastro/status')
  @UseGuards(AuthGuard)
  @PermitirSessaoCadastro()
  @ApiOperation({
    summary: 'Consultar o status do próprio cadastro',
    description:
      'Mostra a situação do cadastro, os dados do CNPJ, a leitura do cartão CNPJ e as correções pedidas. Só o cadastro do usuário autenticado.',
  })
  @ApiResponse({ status: 200, description: 'Status do cadastro.' })
  @ApiResponse({ status: 401, description: 'Usuário não autenticado.' })
  @ApiResponse({ status: 403, description: 'Perfil sem permissão.' })
  @ApiResponse({ status: 404, description: 'Cadastro não encontrado.' })
  async consultarStatus(@Req() request: FastifyRequest) {
    if (request.user.perfil !== Perfil.MPE) {
      throw new ForbiddenException(
        'Somente usuários MPE podem consultar o status do cadastro.',
      );
    }

    const resultado = await this.consultarStatusCadastroMpeUseCase.execute({
      usuarioId: request.user.id,
    });

    return { data: resultado };
  }
}
