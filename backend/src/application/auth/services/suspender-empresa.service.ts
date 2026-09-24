import { Inject, Injectable } from '@nestjs/common';

import { EstadoAcesso } from '../../../generated/prisma/enums';

import type { EmpresaEntity } from '../../../domain/entities/empresa.entity';

import { RegistroNaoEncontradoError } from '../../../domain/errors/persistence.errors';

import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';

import { UNIT_OF_WORK } from '../auth.tokens';

@Injectable()
export class SuspenderEmpresaService {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async executar(cnpj: string): Promise<EmpresaEntity> {
    return this.unitOfWork.executar(async (repositorios) => {
      const empresa = await repositorios.empresas.buscarPorCnpj(cnpj);

      if (!empresa) {
        throw new RegistroNaoEncontradoError(
          'Empresa não encontrada.',
        );
      }

      if (empresa.estadoAcesso === EstadoAcesso.SUSPENSO) {
        return empresa;
      }

      return repositorios.empresas.atualizarEstadoAcesso(
        empresa.id,
        EstadoAcesso.SUSPENSO,
      );
    });
  }
}