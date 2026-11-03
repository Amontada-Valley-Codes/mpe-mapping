import type { DecisaoCadastroEntity } from '../../domain/entities/decisao-cadastro.entity';
import type {
  CriarDecisaoCadastroInput,
  DecisaoCadastroRepository,
} from '../../domain/repositories/decisao-cadastro.repository';

export class FakeDecisaoCadastroRepository
  implements DecisaoCadastroRepository
{
  public decisoes: DecisaoCadastroEntity[] = [];

  private relogio = 0;

  async criar(
    input: CriarDecisaoCadastroInput,
  ): Promise<DecisaoCadastroEntity> {
    // Relógio crescente: decisões criadas no mesmo milissegundo continuam ordenáveis.
    this.relogio += 1;

    const decisao: DecisaoCadastroEntity = {
      id: crypto.randomUUID(),
      empresaId: input.empresaId,
      autorId: input.autorId,
      tipo: input.tipo,
      statusAnterior: input.statusAnterior,
      statusNovo: input.statusNovo,
      motivo: input.motivo ?? null,
      tipoDocumento: input.tipoDocumento ?? null,
      requestId: input.requestId,
      criadoEm: new Date(Date.now() + this.relogio),
    };

    this.decisoes.push(decisao);

    return decisao;
  }

  async listarPorEmpresa(empresaId: string): Promise<DecisaoCadastroEntity[]> {
    return this.decisoes
      .filter((decisao) => decisao.empresaId === empresaId)
      .sort((a, b) => b.criadoEm.getTime() - a.criadoEm.getTime());
  }

  async buscarUltimaPorEmpresa(
    empresaId: string,
  ): Promise<DecisaoCadastroEntity | null> {
    return (await this.listarPorEmpresa(empresaId))[0] ?? null;
  }
}
