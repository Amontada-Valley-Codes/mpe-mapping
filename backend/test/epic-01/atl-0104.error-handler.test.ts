import {
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';

import { AppError } from '../../src/common/errors/app-error';
import { GlobalExceptionFilter } from '../../src/common/filters/global-exception.filter';

describe('ATL-0104 - GlobalExceptionFilter', () => {
  const createHost = (requestId = 'test-request-id') => {
    const response = {
      sent: false,
      status: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
    };

    const request = {
      id: requestId,
    };

    const host = {
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue(request),
        getResponse: jest.fn().mockReturnValue(response),
      }),
    } as unknown as ArgumentsHost;

    return {
      host,
      response,
      request,
    };
  };

  const createLogger = () => ({
    error: jest.fn(),
  });

  it('deve retornar status, code, message e requestId para AppError', () => {
    const logger = createLogger();
    const filter = new GlobalExceptionFilter(logger as any);

    const { host, response } = createHost(
      'c1c1780a-6f40-4cc3-a753-3f896d2caa20',
    );

    const error = new AppError(
      'USUARIO_NAO_ENCONTRADO',
      404,
      'Usuário não encontrado.',
    );

    filter.catch(error, host);

    expect(response.status).toHaveBeenCalledWith(404);

    expect(response.send).toHaveBeenCalledWith({
      error: {
        code: 'USUARIO_NAO_ENCONTRADO',
        message: 'Usuário não encontrado.',
        requestId: 'c1c1780a-6f40-4cc3-a753-3f896d2caa20',
      },
    });
  });

  it('deve retornar 500 e ERRO_INTERNO para erro inesperado', () => {
    const logger = createLogger();
    const filter = new GlobalExceptionFilter(logger as any);

    const { host, response } = createHost();

    const error = new Error(
      'DATABASE_URL=postgresql://usuario:senha@localhost/app',
    );

    filter.catch(error, host);

    expect(response.status).toHaveBeenCalledWith(500);

    expect(response.send).toHaveBeenCalledWith({
      error: {
        code: 'ERRO_INTERNO',
        message: 'Não foi possível concluir a operação.',
        requestId: 'test-request-id',
      },
    });

    const body = JSON.stringify(response.send.mock.calls[0][0]);

    expect(body).not.toContain('DATABASE_URL');
    expect(body).not.toContain('postgresql://');
    expect(body).not.toContain('usuario:senha');
  });

  it('não deve retornar SQL na resposta', () => {
    const logger = createLogger();
    const filter = new GlobalExceptionFilter(logger as any);

    const { host, response } = createHost();

    const error = new Error(
      "SELECT * FROM usuarios WHERE email = 'teste@example.com'",
    );

    filter.catch(error, host);

    const body = JSON.stringify(response.send.mock.calls[0][0]);

    expect(body).not.toContain('SELECT');
    expect(body).not.toContain('usuarios');
    expect(body).not.toContain('email');
  });

  it('não deve retornar stack na resposta', () => {
    const logger = createLogger();
    const filter = new GlobalExceptionFilter(logger as any);

    const { host, response } = createHost();

    const error = new Error('Erro interno');

    filter.catch(error, host);

    const body = JSON.stringify(response.send.mock.calls[0][0]);

    expect(body).not.toContain('Error: Erro interno');
    expect(body).not.toContain('at ');
    expect(body).not.toContain('stack');
  });

  it('deve incluir requestId quando existir', () => {
    const logger = createLogger();
    const filter = new GlobalExceptionFilter(logger as any);

    const { host, response } = createHost('abc-12345');

    const error = new AppError(
      'ERRO_TESTE',
      400,
      'Erro de teste.',
    );

    filter.catch(error, host);

    expect(response.send).toHaveBeenCalledWith({
      error: {
        code: 'ERRO_TESTE',
        message: 'Erro de teste.',
        requestId: 'abc-12345',
      },
    });
  });

  it('deve padronizar HttpException 400', () => {
    const logger = createLogger();
    const filter = new GlobalExceptionFilter(logger as any);

    const { host, response } = createHost();

    const error = new HttpException(
      'Mensagem interna',
      HttpStatus.BAD_REQUEST,
    );

    filter.catch(error, host);

    expect(response.status).toHaveBeenCalledWith(400);

    expect(response.send).toHaveBeenCalledWith({
      error: {
        code: 'VALIDACAO_FALHOU',
        message: 'Verifique os dados enviados.',
        requestId: 'test-request-id',
      },
    });
  });

  it('deve padronizar rota inexistente com 404', () => {
    const logger = createLogger();
    const filter = new GlobalExceptionFilter(logger as any);

    const { host, response } = createHost();

    const error = new HttpException(
      'Cannot GET /nao-existe',
      HttpStatus.NOT_FOUND,
    );

    filter.catch(error, host);

    expect(response.status).toHaveBeenCalledWith(404);

    expect(response.send).toHaveBeenCalledWith({
      error: {
        code: 'ROTA_NAO_ENCONTRADA',
        message: 'Rota não encontrada.',
        requestId: 'test-request-id',
      },
    });
  });

  it('não deve enviar resposta quando reply.sent for true', () => {
    const logger = createLogger();
    const filter = new GlobalExceptionFilter(logger as any);

    const response = {
      sent: true,
      status: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
    };

    const host = {
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue({
          id: 'test-request-id',
        }),
        getResponse: jest.fn().mockReturnValue(response),
      }),
    } as unknown as ArgumentsHost;

    filter.catch(new Error('erro'), host);

    expect(response.status).not.toHaveBeenCalled();
    expect(response.send).not.toHaveBeenCalled();
  });

  it('deve permitir safeDetails sanitizados', () => {
    const logger = createLogger();
    const filter = new GlobalExceptionFilter(logger as any);

    const { host, response } = createHost();

    const error = new AppError(
      'VALIDACAO_FALHOU',
      400,
      'Verifique os dados enviados.',
      [
        {
          field: 'email',
          message: 'Email inválido.',
        },
      ],
    );

    filter.catch(error, host);

    expect(response.send).toHaveBeenCalledWith({
      error: {
        code: 'VALIDACAO_FALHOU',
        message: 'Verifique os dados enviados.',
        requestId: 'test-request-id',
        details: [
          {
            field: 'email',
            message: 'Email inválido.',
          },
        ],
      },
    });
  });

  it('não deve expor details em formato não permitido', () => {
    const logger = createLogger();
    const filter = new GlobalExceptionFilter(logger as any);

    const { host, response } = createHost();

    const error = new AppError(
      'VALIDACAO_FALHOU',
      400,
      'Verifique os dados enviados.',
      {
        sql: 'SELECT * FROM usuarios',
        database: 'DATABASE_URL=secret',
      },
    );

    filter.catch(error, host);

    const body = JSON.stringify(response.send.mock.calls[0][0]);

    expect(body).not.toContain('SELECT');
    expect(body).not.toContain('DATABASE_URL');
    expect(body).not.toContain('database');
  });

  it('deve registrar erro inesperado no logger', () => {
    const logger = createLogger();
    const filter = new GlobalExceptionFilter(logger as any);

    const { host } = createHost();

    const error = new Error('Erro interno');

    filter.catch(error, host);

    expect(logger.error).toHaveBeenCalledWith(
      {
        err: error,
        requestId: 'test-request-id',
      },
      'Erro inesperado',
    );
  });
});