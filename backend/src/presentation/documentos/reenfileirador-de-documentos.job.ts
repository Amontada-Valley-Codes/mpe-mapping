import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';

import { ReenfileirarProcessamentosPendentesUseCase } from '../../application/documentos/use-cases/reenfileirar-processamentos-pendentes.use-case';

const A_CADA_MS = 30_000;

/**
 * Roda no processo do worker. Publica na fila os documentos que foram salvos
 * quando o Redis estava indisponível. Repetir é seguro (jobId determinístico).
 */
@Injectable()
export class ReenfileiradorDeDocumentosJob
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger('ReenfileiradorDeDocumentos');
  private timer?: NodeJS.Timeout;
  private emExecucao = false;

  constructor(
    private readonly reenfileirar: ReenfileirarProcessamentosPendentesUseCase,
  ) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') return;

    void this.rodar();
    this.timer = setInterval(() => void this.rodar(), A_CADA_MS);
    // Não segura o processo aberto só por causa do relógio.
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async rodar(): Promise<void> {
    // Rodadas não se sobrepõem: se uma demorar, a próxima espera.
    if (this.emExecucao) return;

    this.emExecucao = true;

    try {
      const total = await this.reenfileirar.executar();

      if (total > 0) {
        this.logger.log(
          JSON.stringify({ evento: 'documentos_reenfileirados', total }),
        );
      }
    } catch (erro) {
      this.logger.error(
        JSON.stringify({
          evento: 'reenfileirador_falhou',
          motivo: erro instanceof Error ? erro.name : 'desconhecido',
        }),
      );
    } finally {
      this.emExecucao = false;
    }
  }
}
