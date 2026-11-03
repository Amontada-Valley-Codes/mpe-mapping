import type {
  StatusCadastro,
  TipoDecisaoCadastro,
  TipoDocumento,
} from '../enums';

export type DecisaoCadastroEntity = {
  id: string;
  empresaId: string;
  autorId: string;
  tipo: TipoDecisaoCadastro;
  statusAnterior: StatusCadastro;
  statusNovo: StatusCadastro;
  motivo: string | null;
  tipoDocumento: TipoDocumento | null;
  requestId: string;
  criadoEm: Date;
};
