import { Controller, Get } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';

import { registerRequestContext } from '../../src/common/plugins/request-context.plugin';

@Controller()
class TestController {
  @Get('/test')
  test() {
    return {
      ok: true,
    };
  }

  @Get('/error')
  error() {
    throw new Error('test error');
  }
}

describe('ATL-0105 - Request ID', () => {
  let app: NestFastifyApplication;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [TestController],
    }).compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );

    registerRequestContext(app);

    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('geração de ID', () => {
    it('deve gerar UUID quando não recebe X-Request-Id', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/test',
      });

      const requestId = response.headers['x-request-id'];

      expect(response.statusCode).toBe(200);
      expect(requestId).toEqual(expect.any(String));

      expect(requestId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    });

    it('deve gerar IDs diferentes para duas requisições sem cabeçalho', async () => {
      const response1 = await app.inject({
        method: 'GET',
        url: '/test',
      });

      const response2 = await app.inject({
        method: 'GET',
        url: '/test',
      });

      const requestId1 = response1.headers['x-request-id'];
      const requestId2 = response2.headers['x-request-id'];

      expect(requestId1).toBeDefined();
      expect(requestId2).toBeDefined();

      expect(requestId1).not.toBe(requestId2);
    });
  });

  describe('preservação do ID', () => {
    it('deve preservar X-Request-Id válido', async () => {
      const requestId = 'req-abc-123';

      const response = await app.inject({
        method: 'GET',
        url: '/test',
        headers: {
          'x-request-id': requestId,
        },
      });

      expect(response.statusCode).toBe(200);
      expect(response.headers['x-request-id']).toBe(requestId);
    });

    it('deve aceitar ID com caracteres permitidos', async () => {
      const requestId = 'req:abc_123.456-xyz';

      const response = await app.inject({
        method: 'GET',
        url: '/test',
        headers: {
          'x-request-id': requestId,
        },
      });

      expect(response.statusCode).toBe(200);
      expect(response.headers['x-request-id']).toBe(requestId);
    });

    it('deve aceitar ID com exatamente 100 caracteres', async () => {
      const requestId = 'a'.repeat(100);

      const response = await app.inject({
        method: 'GET',
        url: '/test',
        headers: {
          'x-request-id': requestId,
        },
      });

      expect(response.statusCode).toBe(200);
      expect(response.headers['x-request-id']).toBe(requestId);
    });
  });

  describe('validação de entrada', () => {
    it('deve substituir valor com quebra de linha', async () => {
      const maliciousRequestId = 'req-123\ninjected';

      const response = await app.inject({
        method: 'GET',
        url: '/test',
        headers: {
          'x-request-id': maliciousRequestId,
        },
      });

      const requestId = response.headers['x-request-id'];

      expect(response.statusCode).toBe(200);
      expect(requestId).toEqual(expect.any(String));

      expect(requestId).not.toBe(maliciousRequestId);
      expect(requestId).not.toContain('\n');
      expect(requestId).not.toContain('\r');
    });

    it('deve substituir valor com carriage return', async () => {
      const maliciousRequestId = 'req-123\rinjected';

      const response = await app.inject({
        method: 'GET',
        url: '/test',
        headers: {
          'x-request-id': maliciousRequestId,
        },
      });

      const requestId = response.headers['x-request-id'];

      expect(response.statusCode).toBe(200);
      expect(requestId).toEqual(expect.any(String));

      expect(requestId).not.toBe(maliciousRequestId);
      expect(requestId).not.toContain('\r');
      expect(requestId).not.toContain('\n');
    });

    it('deve substituir valor acima de 100 caracteres', async () => {
      const requestId = 'a'.repeat(101);

      const response = await app.inject({
        method: 'GET',
        url: '/test',
        headers: {
          'x-request-id': requestId,
        },
      });

      const responseRequestId = response.headers['x-request-id'];

      expect(response.statusCode).toBe(200);
      expect(responseRequestId).toEqual(expect.any(String));

      expect(responseRequestId).not.toBe(requestId);
      expect(responseRequestId).toHaveLength(36);

      expect(responseRequestId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    });

    it('deve substituir valor contendo espaços', async () => {
      const requestId = 'req 123';

      const response = await app.inject({
        method: 'GET',
        url: '/test',
        headers: {
          'x-request-id': requestId,
        },
      });

      const responseRequestId = response.headers['x-request-id'];

      expect(response.statusCode).toBe(200);
      expect(responseRequestId).toEqual(expect.any(String));

      expect(responseRequestId).not.toBe(requestId);
      expect(responseRequestId).not.toContain(' ');
    });

    it('deve substituir valor contendo caractere fora da allowlist', async () => {
      const requestId = 'req@123';

      const response = await app.inject({
        method: 'GET',
        url: '/test',
        headers: {
          'x-request-id': requestId,
        },
      });

      const responseRequestId = response.headers['x-request-id'];

      expect(response.statusCode).toBe(200);
      expect(responseRequestId).toEqual(expect.any(String));

      expect(responseRequestId).not.toBe(requestId);
    });
  });

  describe('resposta', () => {
    it('deve retornar X-Request-Id na resposta', async () => {
      const requestId = 'req-response-123';

      const response = await app.inject({
        method: 'GET',
        url: '/test',
        headers: {
          'x-request-id': requestId,
        },
      });

      expect(response.headers['x-request-id']).toBe(requestId);
    });

    it('deve retornar X-Request-Id também em resposta de erro', async () => {
      const requestId = 'req-error-123';

      const response = await app.inject({
        method: 'GET',
        url: '/error',
        headers: {
          'x-request-id': requestId,
        },
      });

      expect(response.statusCode).toBeGreaterThanOrEqual(400);
      expect(response.headers['x-request-id']).toBe(requestId);
    });

    it('deve gerar X-Request-Id em resposta de erro sem cabeçalho', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/error',
      });

      const requestId = response.headers['x-request-id'];

      expect(response.statusCode).toBeGreaterThanOrEqual(400);
      expect(requestId).toEqual(expect.any(String));

      expect(requestId).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    });
  });
});
