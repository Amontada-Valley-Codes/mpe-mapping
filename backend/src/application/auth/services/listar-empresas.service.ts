import { Inject, Injectable } from '@nestjs/common';

import { EstadoAcesso } from '../../../domain/enums';

import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';

import { UNIT_OF_WORK } from '../auth.tokens';

export type ListarEmpresasOutput = {
  cnpj: string;
  razaoSocial: string | null;
  ramo: string | null;
  estadoAcesso: EstadoAcesso;
};

@Injectable()
export class ListarEmpresasService {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async executar(
    estadoAcesso?: EstadoAcesso,
  ): Promise<ListarEmpresasOutput[]> {
    return this.unitOfWork.executar(async (repositorios) => {
      const empresas =
        await repositorios.empresas.listar(estadoAcesso);

      return empresas.map((empresa) => ({
        cnpj: empresa.cnpj,
        razaoSocial: empresa.razaoSocial,
        ramo: empresa.cnaeSelecionado,
        estadoAcesso: empresa.estadoAcesso,
      }));
    });
  }
}