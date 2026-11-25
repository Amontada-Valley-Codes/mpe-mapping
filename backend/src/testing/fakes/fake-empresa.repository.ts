import { EstadoAcesso, StatusCadastro } from '../../domain/enums';

import type { EmpresaEntity } from '../../domain/entities/empresa.entity';

import type {
  CriarEmpresaInput,
  EmpresaRepository,
  ListarCadastrosInput,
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

  async listar(estadoAcesso?: EstadoAcesso): Promise<EmpresaEntity[]> {
    if (!estadoAcesso) {
      return [...this.empresas];
    }

    return this.empresas.filter(
      (empresa) => empresa.estadoAcesso === estadoAcesso,
    );
  }

  async listarCadastros(
    input: ListarCadastrosInput,
  ) {
    const pagina = Math.max(input.pagina, 1);
    const limite = Math.min(Math.max(input.limite, 1), 100);

    let empresas = [...this.empresas];

    if (input.status) {
      const status = [input.status].flat();
      empresas = empresas.filter((empresa) =>
        status.includes(empresa.statusCadastro),
      );
    }

    if (input.busca?.trim()) {
      const busca = input.busca.trim().toLowerCase();

      empresas = empresas.filter(
        (empresa) =>
          empresa.cnpj.includes(busca) ||
          empresa.razaoSocial?.toLowerCase().includes(busca) ||
          empresa.nomeFantasia?.toLowerCase().includes(busca),
      );
    }

    empresas.sort(
      (a, b) => b.criadoEm.getTime() - a.criadoEm.getTime(),
    );

    const total = empresas.length;
    const inicio = (pagina - 1) * limite;
    const itens = empresas.slice(inicio, inicio + limite);

    return {
      itens,
      pagina,
      limite,
      total,
      totalPaginas: Math.ceil(total / limite),
    };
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

  async transicionarStatus(input: {
    id: string;
    de: readonly StatusCadastro[];
    para: StatusCadastro;
  }): Promise<boolean> {
    const empresa = await this.buscarPorId(input.id);

    if (!empresa || !input.de.includes(empresa.statusCadastro)) {
      return false;
    }

    empresa.statusCadastro = input.para;
    empresa.atualizadoEm = new Date();

    return true;
  }

  async atualizarLocalizacao(
    id: string,
    latitude: number,
    longitude: number,
  ): Promise<EmpresaEntity> {
    const empresa = await this.buscarPorId(id);

    if (!empresa) {
      throw new Error(
        'Empresa não encontrada no FakeEmpresaRepository.',
      );
    }

    empresa.latitude = latitude;
    empresa.longitude = longitude;
    empresa.atualizadoEm = new Date();

    return empresa;
  }

  async atualizarEstadoAcesso(
    id: string,
    estadoAcesso: EstadoAcesso,
  ): Promise<EmpresaEntity> {
    const empresa = await this.buscarPorId(id);

    if (!empresa) {
      throw new Error('Empresa não encontrada no FakeEmpresaRepository.');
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
      throw new Error('Empresa não encontrada no FakeEmpresaRepository.');
    }

    empresa.limiteDiario = limiteDiario;
    empresa.atualizadoEm = new Date();

    return empresa;
  }
}
