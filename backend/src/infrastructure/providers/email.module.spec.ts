import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { Test } from '@nestjs/testing';

import { EMAIL_SENDER } from '../../application/alertas/alertas.tokens';
import type { EmailSender } from '../../application/alertas/ports/email-sender';
import { EmailModule } from './email.module';
import { ResendEmailSender } from './resend-email-sender';

describe('EmailModule', () => {
  const original = {
    MPE_MAPPING_API_URL: process.env.MPE_MAPPING_API_URL,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM,
  };

  beforeEach(() => {
    process.env.MPE_MAPPING_API_URL = 'http://127.0.0.1:8000';
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;
  });

  afterEach(() => {
    for (const [nome, valor] of Object.entries(original)) {
      if (valor === undefined) {
        delete process.env[nome];
      } else {
        process.env[nome] = valor;
      }
    }
  });

  it('deve disponibilizar o ResendEmailSender com o token EMAIL_SENDER', async () => {
    const modulo = await Test.createTestingModule({
      imports: [EmailModule],
    }).compile();

    expect(modulo.get<EmailSender>(EMAIL_SENDER)).toBeInstanceOf(
      ResendEmailSender,
    );
  });

  it('deve subir sem chave configurada e só falhar ao enviar', async () => {
    const modulo = await Test.createTestingModule({
      imports: [EmailModule],
    }).compile();

    await expect(
      modulo
        .get<EmailSender>(EMAIL_SENDER)
        .enviar({ para: 'a@x.com', assunto: 'Oi', html: '<p>oi</p>' }),
    ).rejects.toMatchObject({ motivo: 'NAO_CONFIGURADO' });
  });
});
