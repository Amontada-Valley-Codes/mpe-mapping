import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';

import {
  AcompanharOportunidadeUseCase,
  DeixarDeAcompanharOportunidadeUseCase,
  ListarAcompanhadasUseCase,
} from '../../application/alertas/acompanhadas.use-cases';
import {
  AtualizarPreferenciaAlertaUseCase,
  ConsultarPreferenciaAlertaUseCase,
} from '../../application/alertas/preferencia-alerta.use-cases';
import { Perfil } from '../../domain/enums';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import {
  AtualizarPreferenciaAlertaDto,
  NumeroControlePncpDto,
} from './dtos/alertas.dto';

// Sem @PermitirSessaoCadastro(): a sessão limitada ao cadastro não chega nestas rotas.
@ApiTags('Alertas')
@Controller({
  path: 'alertas',
  version: '1',
})
@UseGuards(AuthGuard)
export class AlertasController {
  constructor(
    private readonly consultarPreferencia: ConsultarPreferenciaAlertaUseCase,
    private readonly atualizarPreferencia: AtualizarPreferenciaAlertaUseCase,
    private readonly listarAcompanhadas: ListarAcompanhadasUseCase,
    private readonly acompanharOportunidade: AcompanharOportunidadeUseCase,
    private readonly deixarDeAcompanhar: DeixarDeAcompanharOportunidadeUseCase,
  ) {}

  @Get('preferencias')
  @ApiOperation({
    summary: 'Consultar as preferências de alerta por e-mail da empresa',
    description:
      'Sem preferência salva, devolve o padrão: alertas desligados, frequência diária.',
  })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        data: {
          ativo: true,
          frequencia: 'DIARIA',
          municipioConfigurado: true,
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Usuário não autenticado.' })
  @ApiResponse({ status: 403, description: 'Perfil sem permissão.' })
  @ApiResponse({ status: 404, description: 'Cadastro não encontrado.' })
  async consultar(@Req() request: FastifyRequest) {
    this.exigirMpe(request);

    const data = await this.consultarPreferencia.execute({
      usuarioId: request.user.id,
    });

    return { data };
  }

  @Put('preferencias')
  @ApiOperation({
    summary: 'Ligar, desligar e escolher a frequência dos alertas',
    description:
      'Ligar exige cadastro aprovado e acesso liberado. Ao ligar, a empresa só recebe o que for publicado a partir desse momento. Desligar é sempre permitido.',
  })
  @ApiResponse({ status: 200, description: 'Preferência salva.' })
  @ApiResponse({ status: 400, description: 'Dados inválidos.' })
  @ApiResponse({ status: 401, description: 'Usuário não autenticado.' })
  @ApiResponse({
    status: 403,
    description: 'Perfil sem permissão ou acesso não liberado.',
  })
  @ApiResponse({ status: 404, description: 'Cadastro não encontrado.' })
  async atualizar(
    @Body() dto: AtualizarPreferenciaAlertaDto,
    @Req() request: FastifyRequest,
  ) {
    this.exigirMpe(request);

    const data = await this.atualizarPreferencia.execute({
      usuarioId: request.user.id,
      ativo: dto.ativo,
      frequencia: dto.frequencia,
    });

    return { data };
  }

  @Get('acompanhadas')
  @ApiOperation({ summary: 'Listar as oportunidades que a empresa acompanha' })
  @ApiResponse({
    status: 200,
    schema: {
      example: {
        data: { numerosControlePncp: ['07954480000179-1-025006/2026'] },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Usuário não autenticado.' })
  @ApiResponse({ status: 403, description: 'Perfil sem permissão.' })
  @ApiResponse({ status: 404, description: 'Cadastro não encontrado.' })
  async listar(@Req() request: FastifyRequest) {
    this.exigirMpe(request);

    const data = await this.listarAcompanhadas.execute({
      usuarioId: request.user.id,
    });

    return { data };
  }

  @Post('acompanhadas')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Acompanhar uma oportunidade',
    description:
      'Idempotente: acompanhar de novo a mesma oportunidade não dá erro. Exige acesso liberado. Limite de 100 por empresa.',
  })
  @ApiResponse({ status: 200, description: 'Oportunidade acompanhada.' })
  @ApiResponse({ status: 400, description: 'Número de controle inválido.' })
  @ApiResponse({ status: 401, description: 'Usuário não autenticado.' })
  @ApiResponse({
    status: 403,
    description: 'Perfil sem permissão ou acesso não liberado.',
  })
  @ApiResponse({ status: 404, description: 'Cadastro não encontrado.' })
  @ApiResponse({ status: 409, description: 'Limite de acompanhadas atingido.' })
  async acompanhar(
    @Body() dto: NumeroControlePncpDto,
    @Req() request: FastifyRequest,
  ) {
    this.exigirMpe(request);

    const data = await this.acompanharOportunidade.execute({
      usuarioId: request.user.id,
      numeroControlePncp: dto.numeroControlePncp,
    });

    return { data };
  }

  // O número de controle tem uma barra, então vai na query e não no caminho.
  @Delete('acompanhadas')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Deixar de acompanhar uma oportunidade',
    description: 'Idempotente: remover o que não está na lista não dá erro.',
  })
  @ApiResponse({ status: 204, description: 'Oportunidade removida.' })
  @ApiResponse({ status: 400, description: 'Número de controle inválido.' })
  @ApiResponse({ status: 401, description: 'Usuário não autenticado.' })
  @ApiResponse({ status: 403, description: 'Perfil sem permissão.' })
  @ApiResponse({ status: 404, description: 'Cadastro não encontrado.' })
  async deixarDeAcompanharOportunidade(
    @Query() query: NumeroControlePncpDto,
    @Req() request: FastifyRequest,
  ): Promise<void> {
    this.exigirMpe(request);

    await this.deixarDeAcompanhar.execute({
      usuarioId: request.user.id,
      numeroControlePncp: query.numeroControlePncp,
    });
  }

  private exigirMpe(request: FastifyRequest): void {
    if (request.user.perfil !== String(Perfil.MPE)) {
      throw new ForbiddenException(
        'Somente usuários MPE podem gerenciar alertas.',
      );
    }
  }
}
