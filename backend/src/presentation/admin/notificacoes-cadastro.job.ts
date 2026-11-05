import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';

import { NotificacoesCadastroService } from '../../application/auth/services/notificacoes-cadastro.service';

const A_CADA_MS = 60_000;

/**
 * Reenvia as notificações de decisão que não saíram na hora (e-mail fora do
 * ar, por exemplo). Repetir é seguro: o envio usa chave de idempotência.
 */
@Injectable()
export class NotificacoesCadastroJob implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('NotificacoesCadastroJob');
  private timer?: NodeJS.Timeout;
  private emExecucao = false;

  constructor(private readonly notificacoes: NotificacoesCadastroService) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') return;

    this.timer = setInterval(() => void this.rodar(), A_CADA_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async rodar(): Promise<void> {
    if (this.emExecucao) return;

    this.emExecucao = true;

    try {
      const { enviadas, falhas } = await this.notificacoes.enviarPendentes();

      if (enviadas > 0 || falhas > 0) {
        this.logger.log(
          JSON.stringify({ evento: 'notificacoes_cadastro', enviadas, falhas }),
        );
      }
    } catch (erro) {
      this.logger.error(
        JSON.stringify({
          evento: 'notificacoes_cadastro_job_falhou',
          motivo: erro instanceof Error ? erro.name : 'desconhecido',
        }),
      );
    } finally {
      this.emExecucao = false;
    }
  }
}
