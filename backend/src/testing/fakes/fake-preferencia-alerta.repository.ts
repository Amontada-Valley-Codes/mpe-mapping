import type { PreferenciaAlertaEntity } from '../../domain/entities/alerta.entity';
import type {
  DestinatarioAlerta,
  PreferenciaAlertaRepository,
  SalvarPreferenciaAlertaInput,
} from '../../domain/repositories/preferencia-alerta.repository';

type ContatoEmpresa = Pick<
  DestinatarioAlerta,
  'nome' | 'email' | 'codigoMunicipio'
>;

export class FakePreferenciaAlertaRepository implements PreferenciaAlertaRepository {
  public preferencias: PreferenciaAlertaEntity[] = [];

  private readonly contatos = new Map<string, ContatoEmpresa>();

  /**
   * Nome, e-mail e município da empresa, que no banco vêm de Empresa e Usuario.
   * O filtro por cadastro aprovado, acesso liberado e usuário ativo é feito na
   * consulta do Prisma, então este fake não o reproduz.
   */
  definirContato(empresaId: string, contato: ContatoEmpresa): void {
    this.contatos.set(empresaId, contato);
  }

  buscarPorEmpresa(empresaId: string): Promise<PreferenciaAlertaEntity | null> {
    return Promise.resolve(
      this.preferencias.find((p) => p.empresaId === empresaId) ?? null,
    );
  }

  salvar(
    input: SalvarPreferenciaAlertaInput,
  ): Promise<PreferenciaAlertaEntity> {
    const agora = new Date();
    const existente = this.preferencias.find(
      (p) => p.empresaId === input.empresaId,
    );

    if (existente) {
      existente.ativo = input.ativo;
      existente.frequencia = input.frequencia;
      existente.atualizadoEm = agora;

      return Promise.resolve(existente);
    }

    const criada: PreferenciaAlertaEntity = {
      id: crypto.randomUUID(),
      empresaId: input.empresaId,
      ativo: input.ativo,
      frequencia: input.frequencia,
      ultimoResumoEm: null,
      criadoEm: agora,
      atualizadoEm: agora,
    };

    this.preferencias.push(criada);

    return Promise.resolve(criada);
  }

  listarDestinatarios(): Promise<DestinatarioAlerta[]> {
    const destinatarios = this.preferencias
      .filter((p) => p.ativo && this.contatos.has(p.empresaId))
      .map((p) => ({
        empresaId: p.empresaId,
        ...this.contatos.get(p.empresaId)!,
        frequencia: p.frequencia,
        ultimoResumoEm: p.ultimoResumoEm,
      }));

    return Promise.resolve(destinatarios);
  }

  async registrarResumoEm(empresaId: string, em: Date): Promise<void> {
    const preferencia = await this.buscarPorEmpresa(empresaId);

    if (!preferencia) {
      throw new Error('Preferência de alerta não encontrada.');
    }

    preferencia.ultimoResumoEm = em;
  }
}
