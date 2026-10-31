import {
    Controller,
    Get,
    Query,
    UseGuards,
    Param,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

import { ListarCadastrosService } from '../../application/auth/services/listar-cadastros.service';
import { Perfil } from '../../domain/enums';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';

import { ListarCadastrosDto } from './dtos/listar-cadastros.dto';
import { BuscarDetalheCadastroService } from '../../application/auth/services/buscar-detalhe-cadastro.service';

@ApiTags('Admin - Cadastros')
@Controller('admin/cadastros')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Perfil.ADMIN)
export class AdminCadastrosController {
    constructor(
        private readonly listarCadastrosService: ListarCadastrosService,
        private readonly buscarDetalheCadastroService: BuscarDetalheCadastroService,
    ) { }

    @Get()
    @ApiOperation({
        summary: 'Listar cadastros pendentes de análise',
        description:
            'Lista os cadastros com paginação, filtro por status e busca por CNPJ ou razão social.',
    })
    @ApiResponse({
        status: 200,
        description: 'Cadastros retornados com sucesso.',
    })
    @ApiResponse({
        status: 401,
        description: 'Usuário não autenticado.',
    })
    @ApiResponse({
        status: 403,
        description: 'Usuário não possui permissão de administrador.',
    })
    async listar(@Query() dto: ListarCadastrosDto) {
        return this.listarCadastrosService.executar(dto);
    }

    @Get(':id')
    @ApiOperation({
        summary: 'Consultar detalhe de um cadastro',
        description:
            'Retorna os dados da empresa, a última consulta CNPJ e os documentos do cadastro, sem expor a chave de armazenamento.',
    })
    @ApiResponse({
        status: 200,
        description: 'Detalhe do cadastro retornado com sucesso.',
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
        description: 'Cadastro não encontrado.',
    })
    async detalhar(@Param('id') id: string) {
        return this.buscarDetalheCadastroService.executar(id);
    }
}