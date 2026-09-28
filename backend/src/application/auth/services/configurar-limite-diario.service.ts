import {BadRequestException, Inject, Injectable, NotFoundException,} from '@nestjs/common';
import type { UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { UNIT_OF_WORK } from '../auth.tokens';

export type ConfigurarLimiteDiarioOutput = {
    cnpj: string;
    limiteDiario: number;
};

@Injectable()
export class ConfigurarLimiteDiarioService {
    constructor(
        @Inject(UNIT_OF_WORK)
        private readonly unitOfWork: UnitOfWork,
    ) { }

    async executar(
        cnpj: string,
        limiteDiario: number,
    ): Promise<ConfigurarLimiteDiarioOutput> {
        if (!Number.isInteger(limiteDiario) || limiteDiario < 0) {
            throw new BadRequestException(
                'O limite diário deve ser um número inteiro maior ou igual a zero.',
            );
        }

        return this.unitOfWork.executar(async (repositorios) => {
            const empresa = await repositorios.empresas.buscarPorCnpj(cnpj);

            if (!empresa) {
                throw new NotFoundException('Empresa não encontrada.');
            }

            const empresaAtualizada =
                await repositorios.empresas.atualizarLimiteDiario(
                    empresa.id,
                    limiteDiario,
                );

            return {
                cnpj: empresaAtualizada.cnpj,
                limiteDiario: empresaAtualizada.limiteDiario,
            };
        });
    }
}