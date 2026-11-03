import type { NotificacaoCadastroEntity } from '../entities/notificacao-cadastro.entity';
import type { TipoDecisaoCadastro } from '../enums';

export type CriarNotificacaoCadastroInput = {
  empresaId: string;
  decisaoId: string;
  tipo: TipoDecisaoCadastro;
};

export interface NotificacaoCadastroRepository {
  criar(
    input: CriarNotificacaoCadastroInput,
  ): Promise<NotificacaoCadastroEntity>;

  /** Ainda não enviadas e com tentativas restantes, da mais antiga para a mais nova. */
  listarPendentes(
    maxTentativas: number,
    limite: number,
  ): Promise<NotificacaoCadastroEntity[]>;

  listarPorEmpresa(empresaId: string): Promise<NotificacaoCadastroEntity[]>;

  marcarEnviada(id: string, quando: Date): Promise<void>;

  /** Soma uma tentativa e guarda só um código curto (nunca texto do erro). */
  registrarFalha(id: string, codigo: string): Promise<void>;
}
