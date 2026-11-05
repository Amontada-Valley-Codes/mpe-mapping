import type { OportunidadeAcompanhadaEntity } from '../../domain/entities/alerta.entity';
import type { AcompanhadaRepository } from '../../domain/repositories/acompanhada.repository';

export class FakeAcompanhadaRepository implements AcompanhadaRepository {
  public acompanhadas: OportunidadeAcompanhadaEntity[] = [];

  adicionar(
    empresaId: string,
    numeroControlePncp: string,
  ): Promise<OportunidadeAcompanhadaEntity> {
    const existente = this.acompanhadas.find(
      (a) =>
        a.empresaId === empresaId &&
        a.numeroControlePncp === numeroControlePncp,
    );

    if (existente) {
      return Promise.resolve(existente);
    }

    const criada: OportunidadeAcompanhadaEntity = {
      id: crypto.randomUUID(),
      empresaId,
      numeroControlePncp,
      criadoEm: new Date(),
    };

    this.acompanhadas.push(criada);

    return Promise.resolve(criada);
  }

  remover(empresaId: string, numeroControlePncp: string): Promise<void> {
    this.acompanhadas = this.acompanhadas.filter(
      (a) =>
        !(
          a.empresaId === empresaId &&
          a.numeroControlePncp === numeroControlePncp
        ),
    );

    return Promise.resolve();
  }

  async listarNumerosPorEmpresa(empresaId: string): Promise<string[]> {
    const lista = await this.listarPorEmpresas([empresaId]);

    return lista.map((a) => a.numeroControlePncp);
  }

  listarPorEmpresas(
    empresaIds: string[],
  ): Promise<OportunidadeAcompanhadaEntity[]> {
    return Promise.resolve(
      this.acompanhadas
        .filter((a) => empresaIds.includes(a.empresaId))
        .sort((a, b) => b.criadoEm.getTime() - a.criadoEm.getTime()),
    );
  }
}
