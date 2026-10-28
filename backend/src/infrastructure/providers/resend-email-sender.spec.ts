import { afterEach, describe, expect, it, jest } from '@jest/globals';

import { EmailSenderError } from '../../application/alertas/errors/email-sender.error';
import {
  RESEND_API_URL,
  RESEND_TIMEOUT_MS,
  ResendEmailSender,
} from './resend-email-sender';

describe('ResendEmailSender', () => {
  const config = {
    apiKey: 're_chave_de_teste',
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
    return new Response(JSON.stringify({ id: 'email-1' }), { status });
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

  it('deve enviar um POST para a API do Resend com chave e remetente', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(respostaDe(200));

    await new ResendEmailSender(config).enviar(mensagem);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const { url, init, headers, body } = chamada(fetchMock);

    expect(url).toBe(RESEND_API_URL);
    expect(init.method).toBe('POST');
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(headers.Authorization).toBe('Bearer re_chave_de_teste');
    expect(headers['Content-Type']).toBe('application/json');
    expect(body).toEqual({
      from: 'Atlas <alertas@atlas.com.br>',
      to: ['responsavel@empresa.com.br'],
      subject: 'Prazo chegando',
      html: '<p>Faltam 3 dias.</p>',
    });
  });

  it('deve incluir a versão em texto quando informada', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(respostaDe(200));

    await new ResendEmailSender(config).enviar({
      ...mensagem,
      texto: 'Faltam 3 dias.',
    });

    expect(chamada(fetchMock).body.text).toBe('Faltam 3 dias.');
  });

  it('deve enviar a chave de idempotência apenas quando informada', async () => {
    const fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(respostaDe(200));

    const sender = new ResendEmailSender(config);

    await sender.enviar(mensagem);
    await sender.enviar({
      ...mensagem,
      chaveIdempotencia: 'PRAZO_3_DIAS:abc',
    });

    const [, semChave] = fetchMock.mock.calls[0];
    const [, comChave] = fetchMock.mock.calls[1];

    expect(
      (semChave as RequestInit).headers as Record<string, string>,
    ).not.toHaveProperty('Idempotency-Key');
    expect(
      ((comChave as RequestInit).headers as Record<string, string>)[
        'Idempotency-Key'
      ],
    ).toBe('PRAZO_3_DIAS:abc');
  });

  it.each([
    ['sem chave', { from: config.from }],
    ['sem remetente', { apiKey: config.apiKey }],
    ['sem nada', {}],
  ])(
    'deve falhar com NAO_CONFIGURADO %s, sem chamar a API',
    async (_nome, parcial) => {
      const fetchMock = jest.spyOn(globalThis, 'fetch');

      const erro = await new ResendEmailSender(parcial)
        .enviar(mensagem)
        .catch((e: unknown) => e);

      expect(erro).toBeInstanceOf(EmailSenderError);
      expect((erro as EmailSenderError).motivo).toBe('NAO_CONFIGURADO');
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('deve falhar com RECUSADO e o status quando o Resend recusa', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(respostaDe(422));

    const erro = await new ResendEmailSender(config)
      .enviar(mensagem)
      .catch((e: unknown) => e);

    expect(erro).toBeInstanceOf(EmailSenderError);
    expect((erro as EmailSenderError).motivo).toBe('RECUSADO');
    expect((erro as EmailSenderError).status).toBe(422);
  });

  it('não deve expor destinatário, chave nem conteúdo na mensagem de erro', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(respostaDe(401));

    const erro = (await new ResendEmailSender(config)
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

    const erro = await new ResendEmailSender(config)
      .enviar(mensagem)
      .catch((e: unknown) => e);

    expect(erro).toBeInstanceOf(EmailSenderError);
    expect((erro as EmailSenderError).motivo).toBe('CONEXAO');
  });

  it('deve falhar com TIMEOUT quando o Resend demora demais', async () => {
    jest.useFakeTimers();

    jest.spyOn(globalThis, 'fetch').mockImplementation(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new Error('abortado')),
          );
        }),
    );

    const promessa = new ResendEmailSender(config, 50).enviar(mensagem);
    const verificacao = expect(promessa).rejects.toMatchObject({
      motivo: 'TIMEOUT',
    });

    await jest.advanceTimersByTimeAsync(50);
    await verificacao;
  });

  it('deve limpar o timer depois de enviar', async () => {
    jest.useFakeTimers();
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(respostaDe(200));

    await new ResendEmailSender(config).enviar(mensagem);

    expect(jest.getTimerCount()).toBe(0);
  });

  it('deve usar 10 segundos como timeout padrão', () => {
    expect(RESEND_TIMEOUT_MS).toBe(10_000);
  });
});
