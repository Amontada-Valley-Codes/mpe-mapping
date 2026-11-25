import { afterEach, describe, expect, it, jest } from '@jest/globals';

import { EmailSenderError } from '../../application/alertas/errors/email-sender.error';
import {
  BREVO_API_URL,
  BREVO_TIMEOUT_MS,
  BrevoEmailSender,
  remetente,
} from './brevo-email-sender';

describe('BrevoEmailSender', () => {
  const config = {
    apiKey: 'xkeysib-chave-de-teste',
    from: 'Atlas <alertas@atlas.com.br>',
  };

  const mensagem = {
    para: 'responsavel@empresa.com.br',
    assunto: 'Prazo chegando',
    html: '<p>Faltam 3 dias.</p>',
  };

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  function respostaDe(status: number) {
    return new Response(JSON.stringify({ messageId: '<1@relay>' }), { status });
  }

  function chamada(fetchMock: jest.SpiedFunction<typeof fetch>) {
    const [url, init] = fetchMock.mock.calls[0];

    return {
      url,
      init: init as RequestInit,
      headers: (init as RequestInit).headers as Record<string, string>,
      body: JSON.parse((init as RequestInit).body as string) as Record<
        string,
        unknown
      >,
    };
  }

  it('deve enviar um POST para a API do Brevo com chave e remetente', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(respostaDe(201));

    await new BrevoEmailSender(config).enviar(mensagem);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const { url, init, headers, body } = chamada(fetchMock);

    expect(url).toBe(BREVO_API_URL);
    expect(init.method).toBe('POST');
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(headers['api-key']).toBe('xkeysib-chave-de-teste');
    expect(headers['Content-Type']).toBe('application/json');
    expect(body).toEqual({
      sender: { name: 'Atlas', email: 'alertas@atlas.com.br' },
      to: [{ email: 'responsavel@empresa.com.br' }],
      subject: 'Prazo chegando',
      htmlContent: '<p>Faltam 3 dias.</p>',
    });
  });

  it('deve incluir a versão em texto quando informada', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(respostaDe(201));

    await new BrevoEmailSender(config).enviar({
      ...mensagem,
      texto: 'Faltam 3 dias.',
    });

    expect(chamada(fetchMock).body.textContent).toBe('Faltam 3 dias.');
  });

  it('deve enviar a chave de idempotência apenas quando informada', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(respostaDe(201));

    const sender = new BrevoEmailSender(config);

    await sender.enviar(mensagem);
    await sender.enviar({
      ...mensagem,
      chaveIdempotencia: 'PRAZO_3_DIAS:abc',
    });

    const corpo = (i: number) =>
      JSON.parse(
        (fetchMock.mock.calls[i][1] as RequestInit).body as string,
      ) as {
        headers?: Record<string, string>;
      };

    expect(corpo(0)).not.toHaveProperty('headers');
    expect(corpo(1).headers).toEqual({ idempotencyKey: 'PRAZO_3_DIAS:abc' });
  });

  it.each([
    ['sem chave', { from: config.from }],
    ['sem remetente', { apiKey: config.apiKey }],
    ['sem nada', {}],
  ])(
    'deve falhar com NAO_CONFIGURADO %s, sem chamar a API',
    async (_nome, parcial) => {
      const fetchMock = jest.spyOn(globalThis, 'fetch');

      const erro = await new BrevoEmailSender(parcial)
        .enviar(mensagem)
        .catch((e: unknown) => e);

      expect(erro).toBeInstanceOf(EmailSenderError);
      expect((erro as EmailSenderError).motivo).toBe('NAO_CONFIGURADO');
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('deve falhar com RECUSADO e o status quando o Brevo recusa', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(respostaDe(422));

    const erro = await new BrevoEmailSender(config)
      .enviar(mensagem)
      .catch((e: unknown) => e);

    expect(erro).toBeInstanceOf(EmailSenderError);
    expect((erro as EmailSenderError).motivo).toBe('RECUSADO');
    expect((erro as EmailSenderError).status).toBe(422);
  });

  it('não deve expor destinatário, chave nem conteúdo na mensagem de erro', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(respostaDe(401));

    const erro = (await new BrevoEmailSender(config)
      .enviar(mensagem)
      .catch((e: unknown) => e)) as EmailSenderError;

    expect(erro.message).not.toContain(mensagem.para);
    expect(erro.message).not.toContain(config.apiKey);
    expect(erro.message).not.toContain('Faltam');
  });

  it('deve falhar com CONEXAO quando a rede cai', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new TypeError('fetch failed'));

    const erro = await new BrevoEmailSender(config)
      .enviar(mensagem)
      .catch((e: unknown) => e);

    expect(erro).toBeInstanceOf(EmailSenderError);
    expect((erro as EmailSenderError).motivo).toBe('CONEXAO');
  });

  it('deve falhar com TIMEOUT quando o Brevo demora demais', async () => {
    jest.useFakeTimers();

    jest.spyOn(globalThis, 'fetch').mockImplementation(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new Error('abortado')),
          );
        }),
    );

    const promessa = new BrevoEmailSender(config, 50).enviar(mensagem);
    const verificacao = expect(promessa).rejects.toMatchObject({
      motivo: 'TIMEOUT',
    });

    await jest.advanceTimersByTimeAsync(50);
    await verificacao;
  });

  it('deve limpar o timer depois de enviar', async () => {
    jest.useFakeTimers();
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(respostaDe(201));

    await new BrevoEmailSender(config).enviar(mensagem);

    expect(jest.getTimerCount()).toBe(0);
  });

  it('deve usar 10 segundos como timeout padrão', () => {
    expect(BREVO_TIMEOUT_MS).toBe(10_000);
  });
});

describe('remetente', () => {
  it('separa nome e e-mail, e aceita só o e-mail', () => {
    expect(remetente('Atlas <alertas@atlas.com.br>')).toEqual({
      name: 'Atlas',
      email: 'alertas@atlas.com.br',
    });
    expect(remetente(' alertas@atlas.com.br ')).toEqual({
      email: 'alertas@atlas.com.br',
    });
    expect(remetente('<alertas@atlas.com.br>')).toEqual({
      email: 'alertas@atlas.com.br',
    });
  });
});
