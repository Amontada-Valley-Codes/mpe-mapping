import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { AssinaturasService } from '../../application/assinaturas/assinaturas.service';
import { Perfil } from '../../domain/enums';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import { ListarAssinaturasAdminDto } from './listar-assinaturas-admin.dto';

@ApiTags('Admin - Assinaturas')
@Controller('admin/assinaturas')
@UseGuards(AuthGuard, RolesGuard)
export class AdminAssinaturasController {
  constructor(private readonly assinaturas: AssinaturasService) {}

  @Get()
  @Roles(Perfil.ADMIN)
  @ApiOperation({
    summary: 'Listar assinaturas',
    description:
      'Assinaturas (Gestor e Empresa), da mais nova para a mais antiga, com quem paga. Paginada (até 100), com filtro por status e busca por nome ou razão social; traz o total por status e as ativas por plano da base inteira. Sem dados de cartão: o pagamento fica no Stripe.',
  })
  @ApiResponse({ status: 200, description: 'Lista de assinaturas.' })
  @ApiResponse({ status: 403, description: 'Usuário não é administrador.' })
  async listar(@Query() dto: ListarAssinaturasAdminDto) {
    return { data: await this.assinaturas.listarParaAdmin(dto) };
  }
}
