import { Controller, Module, Post, HttpCode } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { createTestApp, closeTestApp } from '../helpers/create-test-app';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';

describe('ATL-0101 — bootstrap NestJS + Fastify', () => {
  describe('aplicação real (AppModule via createApplication)', () => {
    let app: NestFastifyApplication;

    beforeAll(async () => {
      app = await createTestApp();
    });

    afterAll(async () => {
      await closeTestApp(app);
    });

    it('responde a uma requisição HTTP via app.inject(), sem porta real aberta', async () => {
      const response = await app.inject({ method: 'GET', url: '/' });
      expect(response.statusCode).toBeLessThan(500);
    });

    it('confirma que o adapter HTTP é o Fastify, não o Express', () => {
      const instance = app.getHttpAdapter().getInstance();
      expect(typeof instance.inject).toBe('function');
      expect(instance.server).toBeDefined();
    });
  });

  describe('limite de body (bodyLimit de 1 MiB)', () => {
    @Controller()
    class EchoController {
      @Post('echo')
      @HttpCode(200)
      echo() {
        return { ok: true };
      }
    }

    @Module({ controllers: [EchoController] })
    class EchoTestModule {}

    let app: NestFastifyApplication;

    beforeAll(async () => {
      const moduleRef = await Test.createTestingModule({
        imports: [EchoTestModule],
      }).compile();

      app = moduleRef.createNestApplication<NestFastifyApplication>(
        new FastifyAdapter({ bodyLimit: 1024 * 1024 }),
      );
      await app.init();
    });

    afterAll(async () => {
      await app.close();
    });

    it('aceita payload dentro do limite de 1 MiB', async () => {
      const payload = JSON.stringify({ data: 'a'.repeat(1024) });

      const response = await app.inject({
        method: 'POST',
        url: '/echo',
        headers: { 'content-type': 'application/json' },
        payload,
      });

      expect(response.statusCode).toBe(200);
    });

    it('responde 413 quando o payload excede 1 MiB', async () => {
      const oversized = JSON.stringify({
        data: 'a'.repeat(1024 * 1024 + 1024),
      });

      const response = await app.inject({
        method: 'POST',
        url: '/echo',
        headers: { 'content-type': 'application/json' },
        payload: oversized,
      });

      expect(response.statusCode).toBe(413);
    });
  });
});
