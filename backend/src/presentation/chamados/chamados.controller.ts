import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { ChamadosService } from '../../application/chamados/chamados.service';
import { Perfil } from '../../domain/enums';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import {
  AbrirChamadoDto,
  FiltroChamadosDto,
  ResponderChamadoDto,
  StatusChamadoDto,
} from './dtos';

/** "Fale com a gente": qualquer usuário logado abre e acompanha os seus. */
@ApiTags('Chamados')
@Controller('chamados')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Perfil.ADMIN, Perfil.GESTOR, Perfil.MPE)
export class ChamadosController {
  constructor(private readonly chamados: ChamadosService) {}

  @Post()
  async abrir(@Req() req: FastifyRequest, @Body() dto: AbrirChamadoDto) {
    return {
      data: await this.chamados.abrir(
        req.user.id,
        dto.categoria ?? 'DUVIDA',
        dto.assunto,
        dto.texto,
      ),
    };
  }

  @Get()
  async meus(@Req() req: FastifyRequest) {
    return { data: await this.chamados.listarMeus(req.user.id) };
  }

  @Get(':id')
  async detalhar(@Req() req: FastifyRequest, @Param('id') id: string) {
    return { data: await this.chamados.detalhar(id, req.user) };
  }

  @Post(':id/mensagens')
  async responder(
    @Req() req: FastifyRequest,
    @Param('id') id: string,
    @Body() dto: ResponderChamadoDto,
  ) {
    return { data: await this.chamados.responder(id, req.user, dto.texto) };
  }
}

/** Fila de chamados do administrador. */
@ApiTags('Admin - Chamados')
@Controller('admin/chamados')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Perfil.ADMIN)
export class AdminChamadosController {
  constructor(private readonly chamados: ChamadosService) {}

  @Get()
  async listar(@Query() filtro: FiltroChamadosDto) {
    return { data: await this.chamados.listarTodos(filtro.status) };
  }

  @Patch(':id/status')
  async status(@Param('id') id: string, @Body() dto: StatusChamadoDto) {
    return { data: await this.chamados.mudarStatus(id, dto.status) };
  }
}
