import type { TipoAlerta } from '../enums/tipo-alerta.enum';

/** Tamanho da coluna `erro`: mensagens maiores são cortadas antes de gravar. */
export const ERRO_ENVIO_ALERTA_MAX = 300;

export type ItemEnvioAlerta = {
  tipo: TipoAlerta;
  /** Ex.: PRAZO_3_DIAS:<numeroControlePncp> ou RESUMO:2026-10-28. Único por empresa. */
  chave: string;
};

export interface EnvioAlertaRepository {
  /** Das chaves informadas, quais já foram enviadas com sucesso. */
  chavesJaEnviadas(empresaId: string, chaves: string[]): Promise<Set<string>>;

  /** Marca como ENVIADO. Repetir uma chave já enviada não muda nada. */
  registrarEnvios(empresaId: string, itens: ItemEnvioAlerta[]): Promise<void>;

  /** Marca como FALHOU e soma uma tentativa. Nunca rebaixa uma chave já enviada. */
  registrarFalha(
    empresaId: string,
    itens: ItemEnvioAlerta[],
    erro: string,
  ): Promise<void>;
}
