import type { PreferenciaAlertaEntity } from '../entities/alerta.entity';
import type { FrequenciaAlerta } from '../enums/frequencia-alerta.enum';

export type SalvarPreferenciaAlertaInput = {
  empresaId: string;
  ativo: boolean;
  frequencia: FrequenciaAlerta;
};

/** Quem pode receber alerta agora: dados que o job precisa para decidir e enviar. */
export type DestinatarioAlerta = {
  empresaId: string;
  nome: string;
  email: string;
  codigoMunicipio: string | null;
  frequencia: FrequenciaAlerta;
  ultimoResumoEm: Date | null;
};

export interface PreferenciaAlertaRepository {
  buscarPorEmpresa(empresaId: string): Promise<PreferenciaAlertaEntity | null>;

  /** Cria ou atualiza a preferência da empresa. Não mexe em `ultimoResumoEm`. */
  salvar(input: SalvarPreferenciaAlertaInput): Promise<PreferenciaAlertaEntity>;

  /**
   * Empresas com alertas ligados, cadastro aprovado, acesso liberado
   * e usuário ativo. As demais nunca recebem e-mail.
   */
  listarDestinatarios(): Promise<DestinatarioAlerta[]>;

  registrarResumoEm(empresaId: string, em: Date): Promise<void>;
}
