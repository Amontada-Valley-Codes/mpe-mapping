import { Inject, Injectable } from '@nestjs/common';
import type { OwnershipReader } from '../../../application/auth/ports/ownership-reader';
import { UNIT_OF_WORK } from '../../../application/auth/auth.tokens';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';

@Injectable()
export class DocumentoOwnershipReader implements OwnershipReader {
  constructor(
    @Inject(UNIT_OF_WORK)
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async findOwnerCompanyId(resourceId: string): Promise<string | null> {
    return this.unitOfWork.executar(async (repositorios) => {
      const documento = await repositorios.documentos.buscarPorId(resourceId);

      return documento?.empresaId ?? null;
    });
  }
}
