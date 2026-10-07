import type { SessaoEntity } from "../../domain/entities/sessao.entity";

import type {
  CriarSessaoInput,
  SessaoRepository,
} from "../../domain/repositories/sessao.repository";

export class FakeSessaoRepository
  implements SessaoRepository
{
  public sessoes: SessaoEntity[] = [];

  async criar(
    input: CriarSessaoInput,
  ): Promise<SessaoEntity> {
    const sessao: SessaoEntity = {
      id: crypto.randomUUID(),
      usuarioId: input.usuarioId,
      refreshTokenHash: input.refreshTokenHash,
      expiraEm: input.expiraEm,
      revogadaEm: null,
      criadoEm: new Date(),
    };

    this.sessoes.push(sessao);

    return sessao;
  }

  async buscarPorId(
    id: string,
  ): Promise<SessaoEntity | null> {
    return (
      this.sessoes.find(
        (sessao) => sessao.id === id,
      ) ?? null
    );
  }

  async buscarPorRefreshTokenHash(
    refreshTokenHash: string,
  ): Promise<SessaoEntity | null> {
    return (
      this.sessoes.find(
        (sessao) =>
          sessao.refreshTokenHash === refreshTokenHash,
      ) ?? null
    );
  }

  async revogar(id: string): Promise<void> {
    const sessao = await this.buscarPorId(id);

    if (!sessao) {
      return;
    }

    sessao.revogadaEm = new Date();
  }

  async revogarTodasDoUsuario(
    usuarioId: string,
  ): Promise<void> {
    for (const sessao of this.sessoes) {
      if (
        sessao.usuarioId === usuarioId &&
        sessao.revogadaEm === null
      ) {
        sessao.revogadaEm = new Date();
      }
    }
  }
}