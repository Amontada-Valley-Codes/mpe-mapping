import {
  Body,
  Controller,
  ForbiddenException,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { FastifyRequest } from 'fastify';

import { Perfil } from '../../domain/enums';
import { RegisterCompanyUseCase } from '../../application/empresas/register-empresa.use-case';
import { ConfirmarCadastroEmpresaUseCase } from '../../application/empresas/confirmar-cadastro-empresa.use-case';
import { ConsultarCnpjDto } from './dtos/consultar-cnpj.dto';
import { ConfirmarCadastroEmpresaDto } from './dtos/confirmar-cadastro-empresa.dto';
import { AuthGuard } from '../../infrastructure/auth/guards/auth.guard';

@ApiTags('Empresas')
@Controller({
  path: 'empresas',
  version: '1',
})
export class EmpresasController {
  constructor(
    private readonly registerCompanyUseCase: RegisterCompanyUseCase,
    private readonly confirmarCadastroEmpresaUseCase: ConfirmarCadastroEmpresaUseCase,
  ) {}

  @Post()
  // Rota aberta que consulta o OpenCNPJ (limite por IP): sem freio, qualquer um
  // esgota a cota que a carga de dados também usa.
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Consultar dados de uma empresa pelo CNPJ',
    description:
      'Consulta os dados cadastrais na OpenCNPJ para apresentação e confirmação antes do cadastro.',
  })
  @ApiResponse({
    status: 200,
    description: 'Dados da empresa consultados com sucesso.',
  })
  @ApiResponse({
    status: 400,
    description: 'CNPJ inválido ou corpo da requisição inválido.',
  })
  @ApiResponse({
    status: 404,
    description: 'CNPJ não encontrado na OpenCNPJ.',
  })
  async consultarCnpj(@Body() dto: ConsultarCnpjDto) {
    return this.registerCompanyUseCase.execute(dto.cnpj);
  }

  @Post('confirmar')
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary: 'Confirmar e concluir o cadastro de uma empresa',
    description: 'Persiste os dados confirmados pelo usuário autenticado.',
  })
  @ApiResponse({
    status: 201,
    description: 'Cadastro da empresa concluído.',
  })
  @ApiResponse({
    status: 400,
    description: 'Dados de cadastro inválidos.',
  })
  @ApiResponse({
    status: 401,
    description: 'Usuário não autenticado.',
  })
  @ApiResponse({
    status: 403,
    description: 'Perfil sem permissão para cadastrar empresa.',
  })
  @ApiResponse({
    status: 409,
    description: 'CNPJ duplicado ou usuário já vinculado a uma empresa.',
  })
  async confirmarCadastro(
    @Body() dto: ConfirmarCadastroEmpresaDto,
    @Req() request: FastifyRequest,
  ) {
    if (request.user.perfil !== Perfil.MPE) {
      throw new ForbiddenException(
        'Somente usuários MPE podem cadastrar uma empresa.',
      );
    }

    const empresa = await this.confirmarCadastroEmpresaUseCase.execute({
      ...dto,
      usuarioId: request.user.id,
    });

    return {
      id: empresa.id,
      cnpj: empresa.cnpj,
      razaoSocial: empresa.razaoSocial,
      municipio: empresa.municipio,
      estadoAcesso: empresa.estadoAcesso,
      statusCadastro: empresa.statusCadastro,
    };
  }
}
