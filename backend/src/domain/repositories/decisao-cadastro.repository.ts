import type { DecisaoCadastroEntity } from '../entities/decisao-cadastro.entity';
import type {
  StatusCadastro,
  TipoDecisaoCadastro,
  TipoDocumento,
} from '../enums';

export type CriarDecisaoCadastroInput = {
  empresaId: string;
  autorId: string;
  tipo: TipoDecisaoCadastro;
  statusAnterior: StatusCadastro;
  statusNovo: StatusCadastro;
  motivo?: string | null;
  tipoDocumento?: TipoDocumento | null;
  requestId: string;
};

export interface DecisaoCadastroRepository {
  criar(input: CriarDecisaoCadastroInput): Promise<DecisaoCadastroEntity>;

  /** Da mais recente para a mais antiga. */
  listarPorEmpresa(empresaId: string): Promise<DecisaoCadastroEntity[]>;

  buscarUltimaPorEmpresa(
    empresaId: string,
  ): Promise<DecisaoCadastroEntity | null>;
}
