import { EstadoAcesso, StatusCadastro } from '../../domain/enums';

import type { EmpresaEntity } from '../../domain/entities/empresa.entity';

import type {
  CriarEmpresaInput,
  EmpresaRepository,
} from '../../domain/repositories/empresa.repository';

export class FakeEmpresaRepository implements EmpresaRepository {
  public empresas: EmpresaEntity[] = [];

  async buscarPorId(id: string): Promise<EmpresaEntity | null> {
    return this.empresas.find((empresa) => empresa.id === id) ?? null;
  }

  async buscarPorCnpj(cnpj: string): Promise<EmpresaEntity | null> {
    return this.empresas.find((empresa) => empresa.cnpj === cnpj) ?? null;
  }

  async buscarPorUsuarioId(usuarioId: string): Promise<EmpresaEntity | null> {
    return (
      this.empresas.find((empresa) => empresa.usuarioId === usuarioId) ?? null
    );
  }

  async listar(estadoAcesso?: EstadoAcesso,): Promise<EmpresaEntity[]> {
    if (!estadoAcesso) {
      return [...this.empresas];
    }

    return this.empresas.filter(
      (empresa) => empresa.estadoAcesso === estadoAcesso,
    );
  }

  async criar(input: CriarEmpresaInput): Promise<EmpresaEntity> {
    const agora = new Date();

    const empresa: EmpresaEntity = {
      id: crypto.randomUUID(),

      usuarioId: input.usuarioId,

      cnpj: input.cnpj,

      razaoSocial: input.razaoSocial,
      nomeFantasia: input.nomeFantasia ?? null,
      situacaoCadastral: input.situacaoCadastral ?? null,

      cnaeSelecionado: null,

      statusCadastro:
        input.statusCadastro ?? StatusCadastro.DOCUMENTOS_PENDENTES,
      estadoAcesso: EstadoAcesso.PENDENTE,

      limiteDiario: 0,

      cep: input.cep ?? null,
      logradouro: input.logradouro ?? null,
      numero: input.numero ?? null,
      complemento: input.complemento ?? null,
      bairro: input.bairro ?? null,
      municipio: input.municipio ?? null,
      codigoMunicipio: input.codigoMunicipio ?? null,
      uf: input.uf ?? null,

      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,

      criadoEm: agora,
      atualizadoEm: agora,
      inativadoEm: null,
    };

    this.empresas.push(empresa);

    return empresa;
  }

  async atualizarStatus(
    id: string,
    status: StatusCadastro,
  ): Promise<EmpresaEntity> {
    const empresa = await this.buscarPorId(id);

    if (!empresa) {
      throw new Error('Empresa não encontrada no FakeEmpresaRepository.');
    }

    empresa.statusCadastro = status;
    empresa.atualizadoEm = new Date();

    return empresa;
  }

  async atualizarEstadoAcesso(
    id: string,
    estadoAcesso: EstadoAcesso,
  ): Promise<EmpresaEntity> {
    const empresa = await this.buscarPorId(id);

    if (!empresa) {
      throw new Error(
        'Empresa não encontrada no FakeEmpresaRepository.',
      );
    }

    empresa.estadoAcesso = estadoAcesso;
    empresa.atualizadoEm = new Date();

    return empresa;
  }

  async atualizarLimiteDiario(
    id: string,
    limiteDiario: number,
  ): Promise<EmpresaEntity> {
    const empresa = await this.buscarPorId(id);

    if (!empresa) {
      throw new Error(
        'Empresa não encontrada no FakeEmpresaRepository.',
      );
    }

    empresa.limiteDiario = limiteDiario;
    empresa.atualizadoEm = new Date();

    return empresa;
  }
}
