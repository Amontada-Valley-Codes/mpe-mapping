import type { StatusEnvioAlerta } from '../../domain/enums';
import {
  ERRO_ENVIO_ALERTA_MAX,
  type EnvioAlertaRepository,
  type ItemEnvioAlerta,
} from '../../domain/repositories/envio-alerta.repository';

export type EnvioAlertaRegistro = ItemEnvioAlerta & {
  empresaId: string;
  status: StatusEnvioAlerta;
  tentativas: number;
  erro: string | null;
};

export class FakeEnvioAlertaRepository implements EnvioAlertaRepository {
  public envios: EnvioAlertaRegistro[] = [];

  private buscar(empresaId: string, chave: string) {
    return this.envios.find(
      (e) => e.empresaId === empresaId && e.chave === chave,
    );
  }

  chavesJaEnviadas(empresaId: string, chaves: string[]): Promise<Set<string>> {
    return Promise.resolve(
      new Set(
        this.envios
          .filter(
            (e) =>
              e.empresaId === empresaId &&
              e.status === 'ENVIADO' &&
              chaves.includes(e.chave),
          )
          .map((e) => e.chave),
      ),
    );
  }

  registrarEnvios(empresaId: string, itens: ItemEnvioAlerta[]): Promise<void> {
    for (const item of itens) {
      const existente = this.buscar(empresaId, item.chave);

      if (!existente) {
        this.envios.push({
          ...item,
          empresaId,
          status: 'ENVIADO',
          tentativas: 1,
          erro: null,
        });
      } else if (existente.status === 'FALHOU') {
        existente.status = 'ENVIADO';
        existente.erro = null;
        existente.tentativas += 1;
      }
    }

    return Promise.resolve();
  }

  registrarFalha(
    empresaId: string,
    itens: ItemEnvioAlerta[],
    erro: string,
  ): Promise<void> {
    const erroCortado = erro.slice(0, ERRO_ENVIO_ALERTA_MAX);

    for (const item of itens) {
      const existente = this.buscar(empresaId, item.chave);

      if (!existente) {
        this.envios.push({
          ...item,
          empresaId,
          status: 'FALHOU',
          tentativas: 1,
          erro: erroCortado,
        });
      } else if (existente.status === 'FALHOU') {
        existente.erro = erroCortado;
        existente.tentativas += 1;
      }
    }

    return Promise.resolve();
  }
}
