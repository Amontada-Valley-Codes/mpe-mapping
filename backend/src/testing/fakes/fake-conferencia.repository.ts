import type { ConferenciaEntity } from '../../domain/entities/conferencia.entity';
import type { ConferenciaRepository } from '../../domain/repositories/conferencia.repository';

export class FakeConferenciaRepository
    implements ConferenciaRepository {
    public conferencias: ConferenciaEntity[] = [];

    async listarPorEmpresa(
        empresaId: string,
    ): Promise<ConferenciaEntity[]> {
        return this.conferencias
            .filter((conferencia) => conferencia.empresaId === empresaId)
            .sort(
                (a, b) =>
                    a.criadoEm.getTime() - b.criadoEm.getTime(),
            );
    }
}