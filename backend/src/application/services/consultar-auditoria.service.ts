import { Perfil } from '../../domain/enums';

import type {
  AuditoriaRepository,
  ListarAuditoriasInput,
  PaginaAuditoria,
} from '../../domain/repositories/auditoria.repository';

export class AcessoAuditoriaNegadoError extends Error {
  constructor() {
    super(
      'Apenas usuários ADMIN podem consultar o histórico de auditoria.',
    );

    this.name =
      'AcessoAuditoriaNegadoError';
  }
}

export type ConsultarAuditoriaInput = {
  perfilSolicitante: Perfil;

  pagina?: number;
  limite?: number;

  entidade?: string;
  entidadeId?: string;

  autorId?: string;
  requestId?: string;
};

export class ConsultarAuditoriaService {
  constructor(
    private readonly auditorias:
      AuditoriaRepository,
  ) {}

  async executar(
    input: ConsultarAuditoriaInput,
  ): Promise<PaginaAuditoria> {
    if (
      input.perfilSolicitante !==
      Perfil.ADMIN
    ) {
      throw new AcessoAuditoriaNegadoError();
    }

    const filtros: ListarAuditoriasInput = {
      pagina:
        Math.max(
          input.pagina ?? 1,
          1,
        ),

      limite:
        Math.min(
          Math.max(
            input.limite ?? 20,
            1,
          ),
          100,
        ),

      entidade:
        input.entidade,

      entidadeId:
        input.entidadeId,

      autorId:
        input.autorId,

      requestId:
        input.requestId,
    };

    return this.auditorias.listar(
      filtros,
    );
  }
}