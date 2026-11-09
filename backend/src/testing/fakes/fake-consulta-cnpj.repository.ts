import type {
  ConsultaCnpjRepository,
  RegistrarConsultaCnpjInput,
} from '../../domain/repositories/consulta-cnpj.repository';

export class FakeConsultaCnpjRepository
  implements ConsultaCnpjRepository {
  public readonly consultas: RegistrarConsultaCnpjInput[] = [];

  async registrar(
    input: RegistrarConsultaCnpjInput,
  ): Promise<void> {
    this.consultas.push(input);
  }

  async buscarUltimaPorEmpresa(
    empresaId: string,
  ): Promise<RegistrarConsultaCnpjInput | null> {
    const consultas = this.consultas
      .filter((consulta) => consulta.empresaId === empresaId)
      .sort(
        (a, b) =>
          (b.consultadoEm?.getTime() ?? 0) -
          (a.consultadoEm?.getTime() ?? 0),
      );

    return consultas[0] ?? null;
  }
}
