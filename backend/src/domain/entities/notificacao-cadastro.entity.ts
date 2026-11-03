import type { TipoDecisaoCadastro } from '../enums';

export type NotificacaoCadastroEntity = {
  id: string;
  empresaId: string;
  decisaoId: string;
  tipo: TipoDecisaoCadastro;
  tentativas: number;
  ultimoErro: string | null;
  enviadoEm: Date | null;
  criadoEm: Date;
};
