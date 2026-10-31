import { Controller, Get, Param, Post, Query, UseGuards, Body, Patch, Req, } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, } from '@nestjs/swagger';
import { SuspenderEmpresaService } from '../../application/auth/services/suspender-empresa.service';
import { ListarEmpresasService } from '../../application/auth/services/listar-empresas.service';
import { EstadoAcesso, Perfil } from '../../domain/enums';
import { LiberarEmpresaService } from '../../application/auth/services/liberar-empresa.service';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';
import { ConfigurarLimiteDiarioDto } from './dtos/configurar-limite-diario.dto';
import { ConfigurarLimiteDiarioService } from '../../application/auth/services/configurar-limite-diario.service';
import type { FastifyRequest } from 'fastify';
import { ListarCadastrosService } from '../../application/auth/services/listar-cadastros.service';
import { ListarCadastrosDto } from './dtos/listar-cadastros.dto';

@ApiTags('Admin - Empresas')
@Controller('admin/empresas')
@UseGuards(AuthGuard, RolesGuard)
export class AdminController {
    constructor(
        private readonly liberarEmpresaService: LiberarEmpresaService,
        private readonly suspenderEmpresaService: SuspenderEmpresaService,
        private readonly listarEmpresasService: ListarEmpresasService,
        private readonly configurarLimiteDiarioService: ConfigurarLimiteDiarioService,
        private readonly listarCadastrosService: ListarCadastrosService,
    ) { }

    @Get()
    @Roles(Perfil.ADMIN)
    @ApiOperation({
        summary: 'Listar empresas',
        description:
            'Lista as empresas cadastradas e permite filtrar pelo estado de acesso.',
    })
    @ApiResponse({
        status: 200,
        description: 'Lista de empresas retornada com sucesso.',
    })
    @ApiResponse({
        status: 401,
        description: 'Usuário não autenticado.',
    })
    @ApiResponse({
        status: 403,
        description: 'Usuário não possui permissão de administrador.',
    })
    async listarEmpresas(
        @Query('estado') estado?: EstadoAcesso,
    ) {
        return this.listarEmpresasService.executar(estado);
    }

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
        @Req() request: FastifyRequest,
    ) {
        return this.liberarEmpresaService.executar(
            cnpj,
            request.user.id,
            request.id,
        );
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
        @Req() request: FastifyRequest,
    ) {
        return this.suspenderEmpresaService.executar(
            cnpj,
            request.user.id,
            request.id,
        );
    }

    @Patch(':cnpj/limite-diario')
    @Roles(Perfil.ADMIN)
    @ApiOperation({
        summary: 'Configurar limite diário de mensagens',
        description:
            'Define a quantidade máxima de mensagens que uma empresa pode enviar por dia.',
    })
    @ApiResponse({
        status: 200,
        description: 'Limite diário atualizado com sucesso.',
    })
    async configurarLimiteDiario(
        @Param('cnpj') cnpj: string,
        @Body() dto: ConfigurarLimiteDiarioDto,
    ) {
        return this.configurarLimiteDiarioService.executar(
            cnpj,
            dto.limiteDiario,
        );
    }
}