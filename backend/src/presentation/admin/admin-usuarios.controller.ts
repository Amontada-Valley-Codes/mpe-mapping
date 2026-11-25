import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { AlterarSituacaoUsuarioService } from '../../application/auth/services/alterar-situacao-usuario.service';
import { ListarUsuariosService } from '../../application/auth/services/listar-usuarios.service';
import { Perfil } from '../../domain/enums';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import { AlterarSituacaoUsuarioDto } from './dtos/alterar-situacao-usuario.dto';
import { ListarUsuariosDto } from './dtos/listar-usuarios.dto';

@ApiTags('Admin - Usuários')
@Controller('admin/usuarios')
@UseGuards(AuthGuard, RolesGuard)
export class AdminUsuariosController {
  constructor(
    private readonly listarUsuariosService: ListarUsuariosService,
    private readonly alterarSituacaoUsuarioService: AlterarSituacaoUsuarioService,
  ) {}

  @Get()
  @Roles(Perfil.ADMIN)
  @ApiOperation({
    summary: 'Listar usuários',
    description:
      'Paginada (até 100 por página), com busca por nome, e-mail ou razão social e filtro por perfil. Traz o total de cada perfil na base. Nunca devolve senha nem tokens.',
  })
  @ApiResponse({ status: 200, description: 'Página de usuários.' })
  @ApiResponse({ status: 401, description: 'Usuário não autenticado.' })
  @ApiResponse({ status: 403, description: 'Usuário não é administrador.' })
  async listar(@Query() dto: ListarUsuariosDto) {
    return this.listarUsuariosService.executar(dto);
  }

  @Patch(':id/situacao')
  @Roles(Perfil.ADMIN)
  @ApiOperation({
    summary: 'Desativar ou reativar um usuário',
    description:
      'ativo=false: ATIVO → INATIVO e as sessões caem na hora. ativo=true: INATIVO ou BLOQUEADO → ATIVO. Quem está PENDENTE não pode ser desativado, e a admin não desativa a própria conta. Auditado.',
  })
  @ApiResponse({ status: 200, description: 'Situação atual do usuário.' })
  @ApiResponse({ status: 404, description: 'Usuário não encontrado.' })
  @ApiResponse({
    status: 409,
    description: 'A situação não permite a mudança.',
  })
  async alterarSituacao(
    @Param('id') id: string,
    @Body() dto: AlterarSituacaoUsuarioDto,
    @Req() request: FastifyRequest,
  ) {
    return this.alterarSituacaoUsuarioService.executar({
      usuarioId: id,
      ativo: dto.ativo,
      adminId: request.user.id,
      requestId: request.id,
    });
  }
}
