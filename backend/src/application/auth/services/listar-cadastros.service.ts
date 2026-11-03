import { Inject, Injectable } from '@nestjs/common';

import type { StatusCadastro } from '../../../domain/enums';
import type { ListarCadastrosInput } from '../../../domain/repositories/empresa.repository';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { UNIT_OF_WORK } from '../auth.tokens';

/** Linha da lista: só o necessário para escolher qual cadastro abrir. */
export type ResumoCadastro = {
  empresaId: string;
  cnpj: string;
  razaoSocial: string | null;
  nomeFantasia: string | null;
  statusCadastro: StatusCadastro;
  municipio: string | null;
  uf: string | null;
  solicitadoEm: Date;
};

export type PaginaResumoCadastro = {
  itens: ResumoCadastro[];
  pagina: number;
  limite: number;
  total: number;
  totalPaginas: number;
};

@Injectable()
export class ListarCadastrosService {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async executar(input: ListarCadastrosInput): Promise<PaginaResumoCadastro> {
    const pagina = await this.unitOfWork.executar((repositorios) =>
      repositorios.empresas.listarCadastros(input),
    );

    return {
      ...pagina,
      itens: pagina.itens.map((empresa) => ({
        empresaId: empresa.id,
        cnpj: empresa.cnpj,
        razaoSocial: empresa.razaoSocial,
        nomeFantasia: empresa.nomeFantasia,
        statusCadastro: empresa.statusCadastro,
        municipio: empresa.municipio,
        uf: empresa.uf,
        solicitadoEm: empresa.criadoEm,
      })),
    };
  }
}
