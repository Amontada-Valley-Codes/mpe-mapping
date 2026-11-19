import { Inject, Injectable } from '@nestjs/common';

import type { Perfil } from '../../../domain/enums';
import type { PaginaUsuariosAdmin } from '../../../domain/repositories/usuario.repository';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { UNIT_OF_WORK } from '../auth.tokens';

export type ListarUsuariosInput = {
  pagina: number;
  limite: number;
  busca?: string;
  perfil?: Perfil;
};

export type PaginaUsuarios = PaginaUsuariosAdmin & {
  pagina: number;
  limite: number;
  totalPaginas: number;
};

/** Lista de usuários da admin, paginada, com o total de cada perfil. */
@Injectable()
export class ListarUsuariosService {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async executar(input: ListarUsuariosInput): Promise<PaginaUsuarios> {
    const limite = Math.min(Math.max(input.limite, 1), 100);
    const pagina = Math.max(input.pagina, 1);
    const resultado = await this.unitOfWork.executar((repositorios) =>
      repositorios.usuarios.listarParaAdmin({ ...input, pagina, limite }),
    );

    return {
      ...resultado,
      pagina,
      limite,
      totalPaginas: Math.ceil(resultado.total / limite),
    };
  }
}
