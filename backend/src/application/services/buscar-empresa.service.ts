import type { EmpresaEntity } from '../../domain/entities/empresa.entity';
import { RegistroNaoEncontradoError } from '../../domain/errors/persistence.errors';
import type { EmpresaRepository } from '../../domain/repositories/empresa.repository';

export class BuscarEmpresaService {
  constructor(
    private readonly empresas: EmpresaRepository,
  ) {}

  async executar(
    empresaId: string,
  ): Promise<EmpresaEntity> {
    const empresa =
      await this.empresas.buscarPorId(empresaId);

    if (!empresa) {
      throw new RegistroNaoEncontradoError(
        'Empresa não encontrada.',
      );
    }

    return empresa;
  }
}