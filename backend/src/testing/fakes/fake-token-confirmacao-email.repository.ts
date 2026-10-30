import type { TokenConfirmacaoEmailEntity } from '../../domain/entities/token-confirmacao-email.entity';
import type {
  CriarTokenConfirmacaoEmailInput,
  TokenConfirmacaoEmailRepository,
} from '../../domain/repositories/token-confirmacao-email.repository';

export class FakeTokenConfirmacaoEmailRepository
  implements TokenConfirmacaoEmailRepository
{
  public tokens: TokenConfirmacaoEmailEntity[] = [];

  async criar(
    input: CriarTokenConfirmacaoEmailInput,
  ): Promise<TokenConfirmacaoEmailEntity> {
    const token: TokenConfirmacaoEmailEntity = {
      id: crypto.randomUUID(),
      usuarioId: input.usuarioId,
      tokenHash: input.tokenHash,
      expiraEm: input.expiraEm,
      usadoEm: null,
      criadoEm: new Date(),
    };

    this.tokens.push(token);

    return token;
  }

  async buscarPorHash(
    tokenHash: string,
  ): Promise<TokenConfirmacaoEmailEntity | null> {
    return this.tokens.find((item) => item.tokenHash === tokenHash) ?? null;
  }

  async marcarComoUsado(id: string, em: Date): Promise<boolean> {
    const token = this.tokens.find((item) => item.id === id);

    if (!token || token.usadoEm) {
      return false;
    }

    token.usadoEm = em;

    return true;
  }
}