import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { ContaEmpresaService } from '../../application/conta-empresa/conta-empresa.service';
import { Perfil } from '../../domain/enums';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import {
  ImportarAcompanhadasDto,
  SalvarEtiquetasDto,
  SalvarPreferenciaAlertaDto,
} from './dtos';

/** Dados da conta da empresa: acompanhadas, etiquetas e alertas. */
@ApiTags('Empresa - Conta')
@Controller('empresa')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Perfil.MPE)
export class ContaEmpresaController {
  constructor(private readonly conta: ContaEmpresaService) {}

  @Get('acompanhadas')
  async acompanhadas(@Req() req: FastifyRequest) {
    return { data: await this.conta.listarAcompanhadas(req.user.id) };
  }

  @Put('acompanhadas/:id')
  async acompanhar(@Req() req: FastifyRequest, @Param('id') id: string) {
    return { data: await this.conta.acompanhar(req.user.id, id) };
  }

  @Delete('acompanhadas/:id')
  async deixar(@Req() req: FastifyRequest, @Param('id') id: string) {
    return { data: await this.conta.deixarDeAcompanhar(req.user.id, id) };
  }

  /** Leva para o servidor o que estava salvo só no navegador. */
  @Post('acompanhadas/importar')
  async importar(
    @Req() req: FastifyRequest,
    @Body() dto: ImportarAcompanhadasDto,
  ) {
    return {
      data: await this.conta.importarAcompanhadas(req.user.id, dto.ids),
    };
  }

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

  @Get('alertas')
  async alertas(@Req() req: FastifyRequest) {
    return { data: await this.conta.preferenciaAlerta(req.user.id) };
  }

  @Put('alertas')
  async salvarAlertas(
    @Req() req: FastifyRequest,
    @Body() dto: SalvarPreferenciaAlertaDto,
  ) {
    return {
      data: await this.conta.salvarPreferenciaAlerta(req.user.id, {
        frequencia: dto.frequencia,
        aviso3Dias: dto.aviso3Dias,
        aviso1Dia: dto.aviso1Dia,
      }),
    };
  }
}
