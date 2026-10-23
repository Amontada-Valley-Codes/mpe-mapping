import type {
  ConsultaCnpjRepository,
  RegistrarConsultaCnpjInput,
} from '../../domain/repositories/consulta-cnpj.repository';

export class FakeConsultaCnpjRepository
  implements ConsultaCnpjRepository
{
  public readonly consultas: RegistrarConsultaCnpjInput[] = [];

  async registrar(
    input: RegistrarConsultaCnpjInput,
  ): Promise<void> {
    this.consultas.push(input);
  }
}
