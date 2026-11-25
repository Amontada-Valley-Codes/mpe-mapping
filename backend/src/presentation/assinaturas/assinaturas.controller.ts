import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
  type RawBodyRequest,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { FastifyRequest } from 'fastify';

import { AssinaturasService } from '../../application/assinaturas/assinaturas.service';
import { Perfil } from '../../domain/enums';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import { IniciarAssinaturaDto } from './iniciar-assinatura.dto';

/** Assinaturas pagas: a conta grátis assina o Gestor; a empresa, o Empresa. */
@ApiTags('Assinaturas')
@Controller('assinaturas')
@UseGuards(AuthGuard, RolesGuard)
export class AssinaturasController {
  constructor(private readonly assinaturas: AssinaturasService) {}

  @Post()
  @Roles(Perfil.CADASTRADO, Perfil.MPE)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Assinar o plano do perfil',
    description:
      'Conta grátis assina o Gestor; empresa assina o Empresa. Cria a assinatura pendente (mensal ou anual, com 2 meses grátis) e devolve a URL do Checkout do Stripe (ou o pagamento simulado, em teste). O acesso só muda quando o webhook confirma o pagamento.',
  })
  @ApiResponse({ status: 201, description: 'URL do pagamento criada.' })
  @ApiResponse({ status: 409, description: 'Já tem uma assinatura.' })
  @ApiResponse({ status: 502, description: 'O Stripe não respondeu.' })
  async iniciar(
    @Req() req: FastifyRequest,
    @Body() body: IniciarAssinaturaDto,
  ) {
    return {
      data: await this.assinaturas.iniciar(
        req.user.id,
        body.periodicidade ?? 'MENSAL',
      ),
    };
  }

  @Get('minha')
  @Roles(Perfil.CADASTRADO, Perfil.GESTOR, Perfil.MPE)
  @ApiOperation({ summary: 'Última assinatura de quem está logado' })
  async minha(@Req() req: FastifyRequest) {
    return { data: await this.assinaturas.minha(req.user.id) };
  }

  @Post('portal')
  @HttpCode(200)
  @Roles(Perfil.CADASTRADO, Perfil.GESTOR, Perfil.MPE)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Abrir o portal do Stripe',
    description:
      'Devolve a URL do Customer Portal: trocar o cartão ou o ciclo, ver faturas e cancelar (no fim do período pago).',
  })
  @ApiResponse({ status: 200, description: 'URL do portal criada.' })
  @ApiResponse({ status: 409, description: 'Ainda não tem assinatura paga.' })
  async portal(@Req() req: FastifyRequest) {
    return { data: await this.assinaturas.portal(req.user.id) };
  }

  @Post(':id/simular-pagamento')
  @HttpCode(200)
  @Roles(Perfil.CADASTRADO, Perfil.MPE)
  @ApiOperation({
    summary: 'Confirmar pagamento de teste',
    description:
      'Só fora de produção e sem Stripe configurado. Ativa a assinatura na hora.',
  })
  async simular(@Req() req: FastifyRequest, @Param('id') id: string) {
    const a = await this.assinaturas.simularPagamento(id, req.user.id);
    return { data: { id: a.id, status: a.status } };
  }
}

/** Avisos (webhooks) do Stripe: a única origem das mudanças de assinatura. */
@ApiTags('Webhooks')
@Controller('webhooks/stripe')
export class StripeWebhookController {
  constructor(private readonly assinaturas: AssinaturasService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Aviso do Stripe',
    description:
      'Confere a assinatura digital (stripe-signature) sobre o corpo bruto, ignora eventos repetidos e relê a assinatura no Stripe.',
  })
  @ApiResponse({ status: 200, description: 'Aviso recebido.' })
  @ApiResponse({ status: 400, description: 'Assinatura digital inválida.' })
  async receber(
    @Req() req: RawBodyRequest<FastifyRequest>,
    @Headers('stripe-signature') assinatura: string | undefined,
  ) {
    const evento = req.rawBody
      ? this.assinaturas.lerEvento(req.rawBody, assinatura)
      : null;
    // 400: o problema é de quem chamou. Erro no processamento vira 500 e o
    // Stripe tenta de novo.
    if (!evento) throw new BadRequestException('Aviso sem assinatura válida.');
    return { data: await this.assinaturas.processarEvento(evento) };
  }
}
