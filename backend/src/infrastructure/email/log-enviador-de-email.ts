import { Logger } from '@nestjs/common';

import type {
  ConfirmacaoDeEmailParaEnviar,
  EnviadorDeEmail,
} from '../../application/cadastro-leve/ports/enviador-de-email';

/**
 * Enviador provisório enquanto o provedor de e-mail não é escolhido.
 * Fora de produção, registra no log o link de confirmação para dar para
 * testar o fluxo. Em produção não registra o link (o token dá acesso à conta).
 */
export class LogEnviadorDeEmail implements EnviadorDeEmail {
  private readonly logger = new Logger('EnviadorDeEmail');

  constructor(
    private readonly urlDoSite: string,
    private readonly producao: boolean,
  ) {}

  linkDeConfirmacao(token: string): string {
    return `${this.urlDoSite}/confirmar-email?token=${encodeURIComponent(token)}`;
  }

  enviarConfirmacaoDeEmail(input: ConfirmacaoDeEmailParaEnviar): Promise<void> {
    if (this.producao) {
      this.logger.warn(
        'Provedor de e-mail não configurado: confirmação de cadastro não enviada.',
      );
      return Promise.resolve();
    }

    this.logger.log(
      `Confirmação de e-mail para ${input.para}: ${this.linkDeConfirmacao(input.token)}`,
    );
    return Promise.resolve();
  }
}
