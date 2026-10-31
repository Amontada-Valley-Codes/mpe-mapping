import { Inject, Injectable } from '@nestjs/common';

import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import type {
    ListarCadastrosInput,
    PaginaCadastro,
} from '../../../domain/repositories/empresa.repository';

import { UNIT_OF_WORK } from '../auth.tokens';

@Injectable()
export class ListarCadastrosService {
    constructor(
        @Inject(UNIT_OF_WORK)
        private readonly unitOfWork: UnitOfWork,
    ) { }

    async executar(
        input: ListarCadastrosInput,
    ): Promise<PaginaCadastro> {
        return this.unitOfWork.executar(async (repositorios) => {
            return repositorios.empresas.listarCadastros(input);
        });
    }
}