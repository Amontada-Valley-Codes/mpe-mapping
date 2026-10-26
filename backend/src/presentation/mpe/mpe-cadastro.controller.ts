import {
  Body,
  Controller,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { FastifyReply, FastifyRequest } from 'fastify';

import { IniciarCadastroMpeUseCase } from '../../application/empresas/iniciar-cadastro-mpe.use-case';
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
}
