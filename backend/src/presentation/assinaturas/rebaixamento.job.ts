import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';

import { AssinaturasService } from '../../application/assinaturas/assinaturas.service';

const UMA_HORA = 60 * 60 * 1000;

/**
 * De hora em hora, devolve à conta grátis quem cancelou e já passou do
 * período pago, e passa quem já assina para o preço novo quando o prazo do
 * aviso chega. Repetir não muda nada, então pode rodar em mais de um servidor.
 */
@Injectable()
export class RebaixamentoDeAssinaturasJob
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger('RebaixamentoDeAssinaturas');
  private timer?: NodeJS.Timeout;

  constructor(private readonly assinaturas: AssinaturasService) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    void this.rodar();
    this.timer = setInterval(() => void this.rodar(), UMA_HORA);
    // Não segura o processo aberto só por causa do relógio.
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async rodar(agora = new Date()) {
    try {
      const n = await this.assinaturas.rebaixarVencidas(agora);
      if (n > 0)
        this.logger.log(
          `${n} conta(s) voltaram a ser grátis (período pago encerrado).`,
        );
    } catch (erro) {
      this.logger.error(
        `Falha ao rebaixar assinaturas vencidas: ${String(erro)}`,
      );
    }

    // Preço novo do admin chegando ao prazo de quem já assina.
    try {
      const n = await this.assinaturas.aplicarPrecosVencidos(agora);
      if (n > 0)
        this.logger.log(`${n} assinatura(s) passaram para o preço novo.`);
    } catch (erro) {
      this.logger.error(`Falha ao aplicar preços novos: ${String(erro)}`);
    }
  }
}
