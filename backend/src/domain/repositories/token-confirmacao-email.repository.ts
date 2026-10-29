import type { TokenConfirmacaoEmailEntity } from "../entities/token-confirmacao-email.entity";

export type CriarTokenConfirmacaoEmailInput = {
  usuarioId: string;
  tokenHash: string;
  expiraEm: Date;
};

export interface TokenConfirmacaoEmailRepository {
  criar(
    input: CriarTokenConfirmacaoEmailInput,
  ): Promise<TokenConfirmacaoEmailEntity>;

  buscarPorHash(
    tokenHash: string,
  ): Promise<TokenConfirmacaoEmailEntity | null>;

  marcarComoUsado(id: string, em: Date): Promise<boolean>;
}