import {
  EmailSender,
  MensagemEmail,
} from '../../application/alertas/ports/email-sender';
import { EmailSenderError } from '../../application/alertas/errors/email-sender.error';

export const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';
export const BREVO_TIMEOUT_MS = 10_000;

export interface BrevoConfig {
  apiKey?: string;
  /** Remetente, no formato "Atlas <alertas@seudominio.com.br>" (verificado no Brevo). */
  from?: string;
}

/** "Atlas <alertas@x.com>" → { name: "Atlas", email: "alertas@x.com" }; só o e-mail também vale. */
export function remetente(from: string): { name?: string; email: string } {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from);
  if (!m) return { email: from.trim() };
  return m[1] ? { name: m[1], email: m[2].trim() } : { email: m[2].trim() };
}

// Chama a API REST do Brevo direto com fetch, sem o SDK, para não somar dependência.
// Sem chave ou remetente, o app sobe normalmente e só o envio falha (NAO_CONFIGURADO).
export class BrevoEmailSender implements EmailSender {
  constructor(
    private readonly config: BrevoConfig,
    private readonly timeoutMs = BREVO_TIMEOUT_MS,
  ) {}

  async enviar(mensagem: MensagemEmail): Promise<void> {
    const { apiKey, from } = this.config;

    if (!apiKey || !from) {
      throw new EmailSenderError('NAO_CONFIGURADO');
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
        response = await fetch(BREVO_API_URL, {
          method: 'POST',
          headers: {
            'api-key': apiKey,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            sender: remetente(from),
            to: [{ email: mensagem.para }],
            subject: mensagem.assunto,
            htmlContent: mensagem.html,
            ...(mensagem.texto ? { textContent: mensagem.texto } : {}),
            // shortcut: o Brevo aceita o campo, mas não documenta descartar repetições;
            // se notificação duplicada virar problema, guardar o envio antes de tentar de novo.
            ...(mensagem.chaveIdempotencia
              ? { headers: { idempotencyKey: mensagem.chaveIdempotencia } }
              : {}),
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
