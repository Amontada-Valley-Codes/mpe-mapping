import { EstadoAcesso, StatusCadastro } from '../enums';
import type { EmpresaEntity } from '../entities/empresa.entity';

export type CriarEmpresaInput = {
  usuarioId: string;
  cnpj: string;

  razaoSocial: string;
  nomeFantasia?: string | null;
  situacaoCadastral?: string | null;

  statusCadastro?: StatusCadastro;

  cep?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  municipio?: string | null;
  codigoMunicipio?: string | null;
  uf?: string | null;

  latitude?: number | null;
  longitude?: number | null;
};

export type ListarCadastrosInput = {
  pagina: number;
  limite: number;

  status?: StatusCadastro;
  busca?: string;
};

export type PaginaCadastro = {
  itens: EmpresaEntity[];

  pagina: number;
  limite: number;

  total: number;
  totalPaginas: number;
};

export interface EmpresaRepository {
  buscarPorId(id: string): Promise<EmpresaEntity | null>;

  buscarPorCnpj(cnpj: string): Promise<EmpresaEntity | null>;

  buscarPorUsuarioId(usuarioId: string): Promise<EmpresaEntity | null>;

  listar(estadoAcesso?: EstadoAcesso): Promise<EmpresaEntity[]>;

  listarCadastros(
    input: ListarCadastrosInput,
  ): Promise<PaginaCadastro>;

  criar(input: CriarEmpresaInput): Promise<EmpresaEntity>;

  atualizarStatus(id: string, status: StatusCadastro): Promise<EmpresaEntity>;

  atualizarLocalizacao(
  id: string,
  latitude: number,
  longitude: number,
): Promise<EmpresaEntity>;

  atualizarEstadoAcesso(
    id: string,
    estadoAcesso: EstadoAcesso,
  ): Promise<EmpresaEntity>;

  atualizarLimiteDiario(
    id: string,
    limiteDiario: number,
  ): Promise<EmpresaEntity>;
}
