import type { NotificacaoCadastroEntity } from '../../domain/entities/notificacao-cadastro.entity';
import type {
  CriarNotificacaoCadastroInput,
  NotificacaoCadastroRepository,
} from '../../domain/repositories/notificacao-cadastro.repository';

export class FakeNotificacaoCadastroRepository
  implements NotificacaoCadastroRepository
{
  public notificacoes: NotificacaoCadastroEntity[] = [];

  async criar(
    input: CriarNotificacaoCadastroInput,
  ): Promise<NotificacaoCadastroEntity> {
    const notificacao: NotificacaoCadastroEntity = {
      id: crypto.randomUUID(),
      empresaId: input.empresaId,
      decisaoId: input.decisaoId,
      tipo: input.tipo,
      tentativas: 0,
      ultimoErro: null,
      enviadoEm: null,
      criadoEm: new Date(),
    };

    this.notificacoes.push(notificacao);

    return notificacao;
  }

  async listarPendentes(
    maxTentativas: number,
    limite: number,
  ): Promise<NotificacaoCadastroEntity[]> {
    return this.notificacoes
      .filter(
        (notificacao) =>
          notificacao.enviadoEm === null &&
          notificacao.tentativas < maxTentativas,
      )
      .slice(0, limite);
  }

  async listarPorEmpresa(
    empresaId: string,
  ): Promise<NotificacaoCadastroEntity[]> {
    return this.notificacoes.filter(
      (notificacao) => notificacao.empresaId === empresaId,
    );
  }

  async marcarEnviada(id: string, quando: Date): Promise<void> {
    const notificacao = this.notificacoes.find((item) => item.id === id);

    if (notificacao) {
      notificacao.enviadoEm = quando;
      notificacao.ultimoErro = null;
    }
  }

  async registrarFalha(id: string, codigo: string): Promise<void> {
    const notificacao = this.notificacoes.find((item) => item.id === id);

    if (notificacao) {
      notificacao.tentativas += 1;
      notificacao.ultimoErro = codigo;
    }
  }
}
