import { Inject, Injectable } from '@nestjs/common';
import type { OwnershipReader } from '../../../application/auth/ports/ownership-reader';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { UNIT_OF_WORK } from '../../../application/auth/auth.tokens';

@Injectable()
export class EmpresaOwnershipReader implements OwnershipReader {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async findOwnerCompanyId(resourceId: string): Promise<string | null> {
    return this.unitOfWork.executar(async (repositorios) => {
      const empresa = await repositorios.empresas.buscarPorId(resourceId);

      return empresa?.id ?? null;
    });
  }
}
