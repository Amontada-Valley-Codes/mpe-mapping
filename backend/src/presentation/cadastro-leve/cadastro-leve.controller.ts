import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { FastifyRequest } from 'fastify';

import { CadastrarUsuarioLeveUseCase } from '../../application/cadastro-leve/cadastrar-usuario-leve.use-case';
import { ConfirmarEmailUseCase } from '../../application/cadastro-leve/confirmar-email.use-case';
import { DescadastrarComunicacoesUseCase } from '../../application/cadastro-leve/descadastrar-comunicacoes.use-case';
import { CadastrarUsuarioLeveDto, TokenDto } from './dtos';

/** Conta grátis (F2.2): cadastro, confirmação de e-mail e descadastro. */
@ApiTags('Cadastro leve')
@Controller('cadastro-leve')
@UseGuards(ThrottlerGuard)
export class CadastroLeveController {
  constructor(
    private readonly cadastrar: CadastrarUsuarioLeveUseCase,
    private readonly confirmar: ConfirmarEmailUseCase,
    private readonly descadastrar: DescadastrarComunicacoesUseCase,
  ) {}

  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Criar conta grátis',
    description:
      'Cria o usuário CADASTRADO (PENDENTE), grava os consentimentos e envia o link de confirmação de e-mail.',
  })
  @ApiResponse({
    status: 201,
    description: 'Conta criada; falta confirmar o e-mail.',
  })
  @ApiResponse({ status: 400, description: 'Dados inválidos.' })
  @ApiResponse({ status: 409, description: 'E-mail já cadastrado.' })
  @ApiResponse({ status: 429, description: 'Muitas tentativas.' })
  async criar(
    @Body() dto: CadastrarUsuarioLeveDto,
    @Req() request: FastifyRequest,
  ) {
    const { proximaEtapa } = await this.cadastrar.execute({
      ...dto,
      requestId: String(request.id),
    });
    return { data: { proximaEtapa } };
  }

  @Post('confirmar-email')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Confirmar o e-mail com o token do link' })
  @ApiResponse({
    status: 200,
    description: 'E-mail confirmado; a conta está ativa.',
  })
  @ApiResponse({ status: 400, description: 'Link inválido ou expirado.' })
  async confirmarEmail(@Body() dto: TokenDto, @Req() request: FastifyRequest) {
    await this.confirmar.execute({
      token: dto.token,
      requestId: String(request.id),
    });
    return { data: { confirmado: true } };
  }

  @Post('descadastrar')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Parar de receber newsletter e alertas' })
  @ApiResponse({ status: 200, description: 'Consentimentos revogados.' })
  @ApiResponse({ status: 400, description: 'Link de descadastro inválido.' })
  async descadastrarComunicacoes(
    @Body() dto: TokenDto,
    @Req() request: FastifyRequest,
  ) {
    const { revogados } = await this.descadastrar.execute({
      token: dto.token,
      requestId: String(request.id),
    });
    return { data: { revogados } };
  }
}
