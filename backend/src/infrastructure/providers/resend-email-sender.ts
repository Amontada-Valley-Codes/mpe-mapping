import {
  EmailSender,
  MensagemEmail,
} from '../../application/alertas/ports/email-sender';
import { EmailSenderError } from '../../application/alertas/errors/email-sender.error';

export const RESEND_API_URL = 'https://api.resend.com/emails';
export const RESEND_TIMEOUT_MS = 10_000;

export interface ResendConfig {
  apiKey?: string;
  /** Remetente, no formato "Atlas <alertas@seudominio.com.br>". */
  from?: string;
}

// Chama a API REST do Resend direto com fetch, sem o SDK, para não somar dependência.
// Sem chave ou remetente, o app sobe normalmente e só o envio falha (NAO_CONFIGURADO).
export class ResendEmailSender implements EmailSender {
  constructor(
    private readonly config: ResendConfig,
    private readonly timeoutMs = RESEND_TIMEOUT_MS,
  ) {}

  async enviar(mensagem: MensagemEmail): Promise<void> {
    const { apiKey, from } = this.config;

    if (!apiKey || !from) {
      throw new EmailSenderError('NAO_CONFIGURADO');
    }

    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    };

    if (mensagem.chaveIdempotencia) {
      headers['Idempotency-Key'] = mensagem.chaveIdempotencia;
    }

    const controller = new AbortController();
    let timedOut = false;

    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);

    try {
      let response: Response;

      try {
        response = await fetch(RESEND_API_URL, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            from,
            to: [mensagem.para],
            subject: mensagem.assunto,
            html: mensagem.html,
            ...(mensagem.texto ? { text: mensagem.texto } : {}),
          }),
          signal: controller.signal,
        });
      } catch {
        throw new EmailSenderError(timedOut ? 'TIMEOUT' : 'CONEXAO');
      }

      if (!response.ok) {
        throw new EmailSenderError('RECUSADO', response.status);
      }
    } finally {
      clearTimeout(timeout);
    }
  }
}
