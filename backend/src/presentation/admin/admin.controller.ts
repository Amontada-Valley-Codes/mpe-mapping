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

import { SuspenderEmpresaService } from '../../application/auth/services/suspender-empresa.service';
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
        private readonly suspenderEmpresaService: SuspenderEmpresaService,
    ) { }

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

    @Post(':cnpj/suspender')
    @Roles(Perfil.ADMIN)
    @ApiOperation({
        summary: 'Suspender empresa',
        description:
            'Suspende o acesso de uma empresa previamente cadastrada.',
    })
    @ApiResponse({
        status: 200,
        description: 'Empresa suspensa com sucesso.',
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
    async suspenderEmpresa(
        @Param('cnpj') cnpj: string,
    ) {
        return this.suspenderEmpresaService.executar(cnpj);
    }
}