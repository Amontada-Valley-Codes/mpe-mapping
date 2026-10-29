import { Body, Controller, Get, Put, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { ContaEmpresaService } from '../../application/conta-empresa/conta-empresa.service';
import { Perfil } from '../../domain/enums';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import { SalvarEtiquetasDto } from './dtos';

/**
 * Etiquetas da conta da empresa. Acompanhadas e preferências de alerta:
 * /alertas/acompanhadas e /alertas/preferencias (AlertasModule).
 */
@ApiTags('Empresa - Conta')
@Controller('empresa')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Perfil.MPE)
export class ContaEmpresaController {
  constructor(private readonly conta: ContaEmpresaService) {}

  @Get('etiquetas')
  async etiquetas(@Req() req: FastifyRequest) {
    return { data: await this.conta.etiquetas(req.user.id) };
  }

  @Put('etiquetas')
  async salvarEtiquetas(
    @Req() req: FastifyRequest,
    @Body() dto: SalvarEtiquetasDto,
  ) {
    return {
      data: await this.conta.salvarEtiquetas(req.user.id, dto.etiquetas),
    };
  }
}
