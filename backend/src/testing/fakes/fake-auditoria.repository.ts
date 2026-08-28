import type { AuditoriaEntity } from "../../domain/entities/auditoria.entity";

import type {
  AuditoriaRepository,
  CriarAuditoriaInput,
} from "../../domain/repositories/auditoria.repository";

export class FakeAuditoriaRepository
  implements AuditoriaRepository
{
  public auditorias: AuditoriaEntity[] = [];

  async criar(
    input: CriarAuditoriaInput,
  ): Promise<AuditoriaEntity> {
    const auditoria: AuditoriaEntity = {
      id: crypto.randomUUID(),

      autorId: input.autorId ?? null,

      acao: input.acao,

      entidade: input.entidade,
      entidadeId: input.entidadeId ?? null,

      requestId: input.requestId,
      motivo: input.motivo ?? null,

      dadosAntes: input.dadosAntes ?? null,
      dadosDepois: input.dadosDepois ?? null,
      metadados: input.metadados ?? null,

      criadoEm: new Date(),
    };

    this.auditorias.push(auditoria);

    return auditoria;
  }

  async listarPorEntidade(
    entidade: string,
    entidadeId: string,
  ): Promise<AuditoriaEntity[]> {
    return this.auditorias
      .filter(
        (auditoria) =>
          auditoria.entidade === entidade &&
          auditoria.entidadeId === entidadeId,
      )
      .sort(
        (a, b) =>
          b.criadoEm.getTime() -
          a.criadoEm.getTime(),
      );
  }

  async listarPorAutor(
    autorId: string,
  ): Promise<AuditoriaEntity[]> {
    return this.auditorias
      .filter(
        (auditoria) =>
          auditoria.autorId === autorId,
      )
      .sort(
        (a, b) =>
          b.criadoEm.getTime() -
          a.criadoEm.getTime(),
      );
  }

  async listarPorRequestId(
    requestId: string,
  ): Promise<AuditoriaEntity[]> {
    return this.auditorias
      .filter(
        (auditoria) =>
          auditoria.requestId === requestId,
      )
      .sort(
        (a, b) =>
          b.criadoEm.getTime() -
          a.criadoEm.getTime(),
      );
  }
}