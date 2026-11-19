import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';

import { AprovarCadastroService } from '../../application/auth/services/aprovar-cadastro.service';
import { BuscarDetalheCadastroService } from '../../application/auth/services/buscar-detalhe-cadastro.service';
import { ConsultarHistoricoCadastroService } from '../../application/auth/services/consultar-historico-cadastro.service';
import { ListarCadastrosService } from '../../application/auth/services/listar-cadastros.service';
import { RejeitarCadastroService } from '../../application/auth/services/rejeitar-cadastro.service';
import { SolicitarCorrecaoCadastroService } from '../../application/auth/services/solicitar-correcao-cadastro.service';
import { Perfil, StatusCadastro } from '../../domain/enums';
import { Roles } from '../../infrastructure/auth/decorators/roles.decorator';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../infrastructure/auth/guards/roles.guard';
import { CadastroParamsDto } from './dtos/cadastro-params.dto';
import {
  RejeitarCadastroDto,
  SolicitarCorrecaoDto,
} from './dtos/decisao-cadastro.dto';
import {
  ListarCadastrosDto,
  ListarHistoricoDto,
  ListarPendentesDto,
} from './dtos/listar-cadastros.dto';

@ApiTags('Admin - Cadastros')
@Controller('admin/cadastros')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Perfil.ADMIN)
export class AdminCadastrosController {
  constructor(
    private readonly listarCadastrosService: ListarCadastrosService,
    private readonly buscarDetalheCadastroService: BuscarDetalheCadastroService,
    private readonly aprovarCadastroService: AprovarCadastroService,
    private readonly solicitarCorrecaoService: SolicitarCorrecaoCadastroService,
    private readonly rejeitarCadastroService: RejeitarCadastroService,
    private readonly consultarHistoricoCadastroService: ConsultarHistoricoCadastroService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Listar cadastros',
    description:
      'Lista os cadastros com paginação, filtro por status e busca por CNPJ ou razão social.',
  })
  @ApiResponse({ status: 200, description: 'Cadastros retornados.' })
  @ApiResponse({ status: 401, description: 'Usuário não autenticado.' })
  @ApiResponse({ status: 403, description: 'Usuário não é administrador.' })
  async listar(@Query() dto: ListarCadastrosDto) {
    return this.listarCadastrosService.executar(dto);
  }

  // Declarada antes de ':empresaId' para não ser tratada como um ID.
  @Get('pendentes')
  @ApiOperation({
    summary: 'Listar cadastros pendentes de análise',
    description: 'Cadastros em análise, com paginação e busca por CNPJ ou nome.',
  })
  @ApiResponse({ status: 200, description: 'Cadastros pendentes retornados.' })
  @ApiResponse({ status: 403, description: 'Usuário não é administrador.' })
  async listarPendentes(@Query() dto: ListarPendentesDto) {
    return this.listarCadastrosService.executar({
      pagina: dto.pagina,
      limite: dto.limite,
      busca: dto.busca,
      status: StatusCadastro.EM_ANALISE,
    });
  }

  @Get(':empresaId')
  @ApiOperation({
    summary: 'Consultar a análise de um cadastro',
    description:
      'Dados declarados, dados da OpenCNPJ, conferência, documentos e histórico de correções. O acesso é auditado.',
  })
  @ApiResponse({ status: 200, description: 'Análise retornada.' })
  @ApiResponse({ status: 403, description: 'Usuário não é administrador.' })
  @ApiResponse({ status: 404, description: 'Cadastro não encontrado.' })
  async detalhar(
    @Param() params: CadastroParamsDto,
    @Req() request: FastifyRequest,
  ) {
    return this.buscarDetalheCadastroService.executar({
      empresaId: params.empresaId,
      adminId: request.user.id,
      requestId: request.id,
    });
  }

  @Get(':empresaId/auditoria')
  @ApiOperation({
    summary: 'Consultar o histórico administrativo do cadastro',
    description:
      'Análises abertas, documentos visualizados e decisões, com responsável e data. Mais recentes primeiro.',
  })
  @ApiResponse({ status: 200, description: 'Histórico retornado.' })
  @ApiResponse({ status: 403, description: 'Usuário não é administrador.' })
  @ApiResponse({ status: 404, description: 'Cadastro não encontrado.' })
  async consultarAuditoria(
    @Param() params: CadastroParamsDto,
    @Query() dto: ListarHistoricoDto,
  ) {
    return this.consultarHistoricoCadastroService.executar({
      empresaId: params.empresaId,
      pagina: dto.pagina,
      limite: dto.limite,
    });
  }

  @Post(':empresaId/aprovar')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Aprovar cadastro',
    description:
      'Exige os documentos obrigatórios lidos (hoje, só o cartão CNPJ). Ativa o usuário MPE, audita e notifica. Repetir a chamada não duplica nada. Com a aprovação automática, só sobra para cadastros antigos em análise.',
  })
  @ApiResponse({ status: 200, description: 'Cadastro aprovado.' })
  @ApiResponse({ status: 404, description: 'Cadastro não encontrado.' })
  @ApiResponse({ status: 409, description: 'Estado não permite a decisão.' })
  @ApiResponse({ status: 422, description: 'Documentos obrigatórios pendentes.' })
  async aprovar(
    @Param() params: CadastroParamsDto,
    @Req() request: FastifyRequest,
  ) {
    return this.aprovarCadastroService.executar({
      empresaId: params.empresaId,
      adminId: request.user.id,
      requestId: request.id,
    });
  }

  @Post(':empresaId/solicitar-correcao')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Solicitar correção de um documento',
    description: 'Informe o tipo do documento e o motivo. O MPE é notificado.',
  })
  @ApiResponse({ status: 200, description: 'Correção solicitada.' })
  @ApiResponse({ status: 404, description: 'Cadastro não encontrado.' })
  @ApiResponse({ status: 409, description: 'Estado não permite a decisão.' })
  async solicitarCorrecao(
    @Param() params: CadastroParamsDto,
    @Body() dto: SolicitarCorrecaoDto,
    @Req() request: FastifyRequest,
  ) {
    return this.solicitarCorrecaoService.executar({
      empresaId: params.empresaId,
      adminId: request.user.id,
      requestId: request.id,
      tipoDocumento: dto.tipoDocumento,
      motivo: dto.motivo,
    });
  }

  @Post(':empresaId/rejeitar')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Rejeitar cadastro',
    description:
      'Exige justificativa. Os documentos são mantidos (retenção). O MPE é notificado.',
  })
  @ApiResponse({ status: 200, description: 'Cadastro rejeitado.' })
  @ApiResponse({ status: 404, description: 'Cadastro não encontrado.' })
  @ApiResponse({ status: 409, description: 'Estado não permite a decisão.' })
  async rejeitar(
    @Param() params: CadastroParamsDto,
    @Body() dto: RejeitarCadastroDto,
    @Req() request: FastifyRequest,
  ) {
    return this.rejeitarCadastroService.executar({
      empresaId: params.empresaId,
      adminId: request.user.id,
      requestId: request.id,
      motivo: dto.motivo,
    });
  }
}
