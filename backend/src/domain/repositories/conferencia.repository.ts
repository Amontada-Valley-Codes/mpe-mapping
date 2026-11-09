import type { ConferenciaEntity } from '../entities/conferencia.entity';

export interface ConferenciaRepository {
    listarPorEmpresa(
        empresaId: string,
    ): Promise<ConferenciaEntity[]>;
}