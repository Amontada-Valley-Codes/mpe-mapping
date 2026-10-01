import { Test } from '@nestjs/testing';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/infrastructure/database/prisma/prisma.service';
import { jest } from '@jest/globals';

describe('ATL-0109 - Health Check', () => {
  let app: NestFastifyApplication;

  const prismaMock = {
    checkConnection: jest.fn<() => Promise<void>>(),
    $connect: jest.fn<() => Promise<void>>(),
    $disconnect: jest.fn<() => Promise<void>>(),
  };

  beforeEach(async () => {
    prismaMock.checkConnection.mockReset();
    prismaMock.$connect.mockReset();
    prismaMock.$disconnect.mockReset();

    prismaMock.checkConnection.mockResolvedValue(undefined);

    process.env.NODE_ENV = 'test';

    process.env.DATABASE_URL =
      process.env.DATABASE_URL ?? 'postgresql://test:test@localhost:5432/test';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication(new FastifyAdapter());

    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterEach(async () => {
    jest.useRealTimers();

    if (app) {
      await app.close();
    }
  });

  it('deve retornar 200 quando o banco estiver disponível', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    expect(response.statusCode).toBe(200);

    const body = response.json();

    expect(body).toEqual({
      service: 'atlas',
      status: 'ok',
      checks: {
        database: 'up',
      },
      timestamp: expect.any(String),
    });

    expect(() => new Date(body.timestamp)).not.toThrow();

    expect(prismaMock.checkConnection).toHaveBeenCalledTimes(1);
  });

  it('deve retornar 503 quando o banco falhar', async () => {
    prismaMock.checkConnection.mockRejectedValueOnce(
      new Error('ECONNREFUSED database password DATABASE_URL SELECT 1'),
    );

    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    expect(response.statusCode).toBe(503);

    const body = response.json();

    expect(body.service).toBe('atlas');
    expect(body.status).toBe('degraded');
    expect(body.checks.database).toBe('down');
  });

  it('deve retornar 503 quando o banco ultrapassar o timeout de 1,5 segundo', async () => {
    jest.useFakeTimers();

    try {
      prismaMock.checkConnection.mockImplementationOnce(
        () => new Promise<void>(() => undefined),
      );

      const requestPromise = app.inject({
        method: 'GET',
        url: '/health',
      });

      await jest.advanceTimersByTimeAsync(5000);

      const response = await requestPromise;

      expect(response.statusCode).toBe(503);

      const body = response.json();

      expect(body).toEqual({
        service: 'atlas',
        status: 'degraded',
        checks: {
          database: 'down',
        },
        timestamp: expect.any(String),
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('deve funcionar sem autenticação', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    expect(response.statusCode).toBe(200);
  });

  it('não deve expor informações internas ou sensíveis', async () => {
    prismaMock.checkConnection.mockRejectedValueOnce(
      new Error(
        'DATABASE_URL=postgresql://user:password@host:5432/db SELECT 1 stack trace',
      ),
    );

    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    expect(response.statusCode).toBe(503);

    const rawBody = response.body;

    expect(rawBody).not.toContain('DATABASE_URL');
    expect(rawBody).not.toContain('postgresql://');
    expect(rawBody).not.toContain('password');
    expect(rawBody).not.toContain('SELECT');
    expect(rawBody).not.toContain('stack');
    expect(rawBody).not.toContain('ECONN');
  });

  it('deve permitir controlar o timestamp durante o teste', async () => {
    const RealDate = Date;

    const fixedTimestamp = '2026-01-01T12:00:00.000Z';

    class MockDate extends RealDate {
      constructor(...args: any[]) {
        if (args.length === 0) {
          super(fixedTimestamp);
        } else {
          super(...(args as [string | number | Date]));
        }
      }

      static now() {
        return new RealDate(fixedTimestamp).getTime();
      }
    }

    global.Date = MockDate as DateConstructor;

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/health',
      });

      expect(response.statusCode).toBe(200);

      const body = response.json();

      expect(body.timestamp).toBe(fixedTimestamp);
    } finally {
      global.Date = RealDate;
    }
  });
});
