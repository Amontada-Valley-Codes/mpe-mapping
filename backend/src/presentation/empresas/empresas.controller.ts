import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { RegisterCompanyUseCase } from '../../application/empresas/register-empresa.use-case';
import { ConsultarCnpjDto } from './dtos/consultar-cnpj.dto';

@ApiTags('Empresas')
@Controller({
  path: 'empresas',
  version: '1',
})
export class EmpresasController {
  constructor(
    private readonly registerCompanyUseCase: RegisterCompanyUseCase,
  ) {}

  @Post()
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
}
