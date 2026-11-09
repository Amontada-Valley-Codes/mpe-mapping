import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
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

/** Upgrade da conta grátis para o Gestor Público. */
@ApiTags('Assinaturas')
@Controller('assinaturas')
@UseGuards(AuthGuard, RolesGuard)
export class AssinaturasController {
  constructor(private readonly assinaturas: AssinaturasService) {}

  @Post()
  @Roles(Perfil.CADASTRADO)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Assinar o Gestor Público',
    description:
      'Cria a assinatura pendente (mensal ou anual, com 2 meses grátis) e devolve o link de pagamento do Mercado Pago (ou o pagamento simulado, em teste).',
  })
  @ApiResponse({ status: 201, description: 'Link de pagamento criado.' })
  @ApiResponse({ status: 409, description: 'Já assina o Gestor Público.' })
  @ApiResponse({ status: 502, description: 'Mercado Pago não respondeu.' })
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
  @Roles(Perfil.CADASTRADO, Perfil.GESTOR)
  @ApiOperation({ summary: 'Última assinatura de quem está logado' })
  async minha(@Req() req: FastifyRequest) {
    return { data: await this.assinaturas.minha(req.user.id) };
  }

  @Post('cancelar')
  @HttpCode(200)
  @Roles(Perfil.GESTOR)
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Cancelar a assinatura do Gestor Público',
    description:
      'Para as cobranças no Mercado Pago. O acesso continua até o fim do período já pago; depois a conta volta a ser grátis.',
  })
  @ApiResponse({
    status: 200,
    description: 'Cancelada; devolve até quando vai o acesso.',
  })
  @ApiResponse({ status: 404, description: 'Sem assinatura ativa.' })
  @ApiResponse({ status: 502, description: 'Mercado Pago não confirmou.' })
  async cancelar(@Req() req: FastifyRequest) {
    return { data: await this.assinaturas.cancelar(req.user.id) };
  }

  @Post(':id/simular-pagamento')
  @HttpCode(200)
  @Roles(Perfil.CADASTRADO)
  @ApiOperation({
    summary: 'Confirmar pagamento de teste',
    description:
      'Só fora de produção e sem Mercado Pago configurado. Ativa a assinatura na hora.',
  })
  async simular(@Req() req: FastifyRequest, @Param('id') id: string) {
    const a = await this.assinaturas.simularPagamento(id, req.user.id);
    return { data: { id: a.id, status: a.status } };
  }
}

/** Avisos do Mercado Pago sobre as assinaturas (preapproval). */
@ApiTags('Webhooks')
@Controller('webhooks/mercado-pago')
export class MercadoPagoWebhookController {
  constructor(private readonly assinaturas: AssinaturasService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({
    summary: 'Aviso do Mercado Pago',
    description:
      'Confere a assinatura digital (x-signature) e atualiza a assinatura consultando a API do Mercado Pago.',
  })
  @ApiResponse({ status: 200, description: 'Aviso recebido.' })
  @ApiResponse({ status: 401, description: 'Assinatura digital inválida.' })
  async receber(
    @Query('type') tipoNaUrl: string | undefined,
    @Query('data.id') idNaUrl: string | undefined,
    @Body() corpo: { type?: string; data?: { id?: string } } | undefined,
    @Headers('x-signature') assinatura: string | undefined,
    @Headers('x-request-id') requestId: string | undefined,
  ) {
    const tipo = tipoNaUrl ?? corpo?.type;
    const dataId = idNaUrl ?? corpo?.data?.id;
    // Outros tipos de aviso (pagamentos avulsos etc.) não interessam aqui.
    if (tipo !== 'subscription_preapproval' || !dataId)
      return { data: { ignorado: true } };
    if (!this.assinaturas.avisoAutentico({ assinatura, requestId, dataId }))
      throw new UnauthorizedException('Aviso sem assinatura válida.');
    const a = await this.assinaturas.processarAviso(dataId);
    return { data: { processado: !!a } };
  }
}
