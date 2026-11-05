import type { ConsentimentoEntity } from '../../domain/entities/consentimento.entity';
import type {
  ConsentimentoRepository,
  RegistrarConsentimentoInput,
} from '../../domain/repositories/consentimento.repository';

export class FakeConsentimentoRepository implements ConsentimentoRepository {
  public consentimentos: ConsentimentoEntity[] = [];

  async registrar(
    input: RegistrarConsentimentoInput,
  ): Promise<ConsentimentoEntity> {
    const consentimento: ConsentimentoEntity = {
      id: crypto.randomUUID(),
      usuarioId: input.usuarioId,
      tipo: input.tipo,
      versaoTermo: input.versaoTermo,
      concedidoEm: new Date(),
      revogadoEm: null,
    };

    this.consentimentos.push(consentimento);

    return consentimento;
  }

  async listarAtivosPorUsuario(
    usuarioId: string,
  ): Promise<ConsentimentoEntity[]> {
    return this.consentimentos.filter(
      (item) => item.usuarioId === usuarioId && item.revogadoEm === null,
    );
  }

  async revogarTodosDoUsuario(usuarioId: string, em: Date): Promise<number> {
    let total = 0;

    for (const item of this.consentimentos) {
      if (item.usuarioId === usuarioId && item.revogadoEm === null) {
        item.revogadoEm = em;
        total += 1;
      }
    }

    return total;
  }
}
