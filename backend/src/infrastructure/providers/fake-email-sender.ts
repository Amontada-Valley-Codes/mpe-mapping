import {
  EmailSender,
  MensagemEmail,
} from '../../application/alertas/ports/email-sender';

export class FakeEmailSender implements EmailSender {
  readonly enviados: MensagemEmail[] = [];

  enviar(mensagem: MensagemEmail): Promise<void> {
    this.enviados.push(mensagem);

    return Promise.resolve();
  }
}
