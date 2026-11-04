import { EstadoAcesso, StatusCadastro } from '../enums';

export type EmpresaEntity = {
  id: string;
  usuarioId: string;

  cnpj: string;

  razaoSocial: string | null;
  nomeFantasia: string | null;

  estadoAcesso: EstadoAcesso;

  limiteDiario: number;

  situacaoCadastral: string | null;

  cnaeSelecionado: string | null;

  statusCadastro: StatusCadastro;

  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  municipio: string | null;
  codigoMunicipio: string | null;
  uf: string | null;

  latitude: number | null;
  longitude: number | null;

  criadoEm: Date;
  atualizadoEm: Date;
  inativadoEm: Date | null;
};
