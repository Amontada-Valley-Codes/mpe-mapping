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

import { RedefinicaoSenhaService } from '../../application/auth/services/redefinicao-senha.service';
import {
  EsqueciSenhaDto,
  RedefinirSenhaDto,
} from './dto/redefinicao-senha.dto';

@ApiTags('Auth')
@Controller('auth')
@UseGuards(ThrottlerGuard)
export class RedefinicaoSenhaController {
  constructor(private readonly redefinicao: RedefinicaoSenhaService) {}

  // shortcut: o limite é por IP; se alguém encher a caixa de outra pessoa, limitar também por e-mail.
  @Post('esqueci-senha')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Pedir o link de troca de senha',
    description:
      'Responde igual exista ou não a conta, para não revelar quem está cadastrado.',
  })
  @ApiResponse({ status: 200, description: 'Pedido recebido.' })
  @ApiResponse({ status: 429, description: 'Muitos pedidos seguidos.' })
  async esqueciSenha(@Body() dto: EsqueciSenhaDto) {
    await this.redefinicao.solicitar(dto.email);

    return { data: { enviado: true } };
  }

  @Post('redefinir-senha')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Trocar a senha com o token do link',
    description: 'Troca a senha e encerra todas as sessões abertas da conta.',
  })
  @ApiResponse({ status: 200, description: 'Senha trocada.' })
  @ApiResponse({ status: 400, description: 'Link inválido ou expirado.' })
  async redefinirSenha(
    @Body() dto: RedefinirSenhaDto,
    @Req() request: FastifyRequest,
  ) {
    await this.redefinicao.redefinir({
      token: dto.token,
      senha: dto.senha,
      requestId: String(request.id),
    });

    return { data: { redefinida: true } };
  }
}
