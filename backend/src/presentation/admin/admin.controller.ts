import {
  Controller,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';

import {
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { Perfil } from '../../domain/enums';
import { LiberarEmpresaService } from '../../application/auth/services/liberar-empresa.service';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';

import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';

@ApiTags('Admin - Empresas')
@Controller('admin/empresas')
@UseGuards(AuthGuard, RolesGuard)
export class AdminController {
  constructor(
    private readonly liberarEmpresaService: LiberarEmpresaService,
  ) {}

  @Post(':cnpj/liberar')
  @Roles(Perfil.ADMIN)
  @ApiOperation({
    summary: 'Liberar empresa',
    description:
      'Libera o acesso de uma empresa previamente cadastrada.',
  })
  @ApiResponse({
    status: 200,
    description: 'Empresa liberada com sucesso.',
  })
  @ApiResponse({
    status: 401,
    description: 'Usuário não autenticado.',
  })
  @ApiResponse({
    status: 403,
    description: 'Usuário não possui permissão de administrador.',
  })
  @ApiResponse({
    status: 404,
    description: 'Empresa não encontrada.',
  })
  async liberarEmpresa(
    @Param('cnpj') cnpj: string,
  ) {
    return this.liberarEmpresaService.executar(cnpj);
  }
}