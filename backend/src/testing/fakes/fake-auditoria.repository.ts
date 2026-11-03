import type { AuditoriaEntity } from "../../domain/entities/auditoria.entity";

import type {
  AuditoriaRepository,
  CriarAuditoriaInput,
  ListarAuditoriasInput,
  PaginaAuditoria,
} from "../../domain/repositories/auditoria.repository";

export class FakeAuditoriaRepository
  implements AuditoriaRepository
{
  public readonly auditorias: AuditoriaEntity[] = [];

  async registrar(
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

  async listar(
    input: ListarAuditoriasInput,
  ): Promise<PaginaAuditoria> {
    let resultado = [
      ...this.auditorias,
    ];

    if (input.alvos) {
      const alvos = input.alvos;

      resultado = resultado.filter((auditoria) =>
        alvos.some(
          (alvo) =>
            alvo.entidade === auditoria.entidade &&
            auditoria.entidadeId !== null &&
            alvo.entidadeIds.includes(auditoria.entidadeId),
        ),
      );
    }

    if (input.entidade) {
      resultado = resultado.filter(
        (auditoria) =>
          auditoria.entidade === input.entidade,
      );
    }

    if (input.entidadeId) {
      resultado = resultado.filter(
        (auditoria) =>
          auditoria.entidadeId === input.entidadeId,
      );
    }

    if (input.autorId) {
      resultado = resultado.filter(
        (auditoria) =>
          auditoria.autorId === input.autorId,
      );
    }

    if (input.requestId) {
      resultado = resultado.filter(
        (auditoria) =>
          auditoria.requestId === input.requestId,
      );
    }

    resultado.sort(
      (a, b) =>
        b.criadoEm.getTime() -
        a.criadoEm.getTime(),
    );

    const pagina = Math.max(
      input.pagina,
      1,
    );

    const limite = Math.min(
      Math.max(input.limite, 1),
      100,
    );

    const total = resultado.length;

    const inicio =
      (pagina - 1) * limite;

    const itens = resultado.slice(
      inicio,
      inicio + limite,
    );

    return {
      itens,
      pagina,
      limite,
      total,
      totalPaginas:
        Math.ceil(total / limite),
    };
  }
}