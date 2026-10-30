export const PLANO_REPOSITORY = Symbol('PLANO_REPOSITORY');

export type CodigoPlano = 'GESTOR' | 'EMPRESA';
export type TipoAlteracaoPreco = 'REDUCAO' | 'AUMENTO';
export type StatusGateway = 'CONFIRMADO' | 'NAO_CONFIGURADO';

export type Plano = {
  codigo: CodigoPlano;
  nome: string;
  precoMensal: number;
  mercadoPagoPlanoId: string | null;
  atualizadoEm: Date;
};

export type AlteracaoPreco = {
  id: string;
  planoCodigo: CodigoPlano;
  precoAnterior: number;
  precoNovo: number;
  tipo: TipoAlteracaoPreco;
  aplicaAssinantesEm: Date;
  statusGateway: StatusGateway;
  autorId: string;
  autorNome: string;
  criadoEm: Date;
};

export interface PlanoRepository {
  listar(): Promise<Plano[]>;

  buscar(codigo: CodigoPlano): Promise<Plano | null>;

  /** Grava o preço novo e o histórico juntos (uma transação). */
  registrarAlteracao(input: {
    planoCodigo: CodigoPlano;
    precoAnterior: number;
    precoNovo: number;
    tipo: TipoAlteracaoPreco;
    aplicaAssinantesEm: Date;
    statusGateway: StatusGateway;
    autorId: string;
  }): Promise<AlteracaoPreco>;

  historico(codigo: CodigoPlano): Promise<AlteracaoPreco[]>;
}
