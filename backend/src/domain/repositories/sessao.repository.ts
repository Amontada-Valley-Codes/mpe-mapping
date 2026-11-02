import type { SessaoEntity } from '../entities/sessao.entity';

export type CriarSessaoInput = {
  usuarioId: string;
  refreshTokenHash: string;
  expiraEm: Date;
};

export interface SessaoRepository {
  criar(input: CriarSessaoInput): Promise<SessaoEntity>;

  buscarPorId(id: string): Promise<SessaoEntity | null>;

  buscarPorRefreshTokenHash(
    refreshTokenHash: string,
  ): Promise<SessaoEntity | null>;

  revogar(id: string): Promise<void>;

  revogarTodasDoUsuario(usuarioId: string): Promise<void>;
}
