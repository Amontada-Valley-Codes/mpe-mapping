import { jest } from '@jest/globals';
import { AuthGuard } from '../../src/infrastructure/auth/guards/auth.guard';
import { Test } from '@nestjs/testing';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import {
  ThrottlerModule,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import fastifyCookie from '@fastify/cookie';
import { createHash } from 'node:crypto';

import { AuthController } from '../../src/presentation/auth/auth.controller';
import { LoginService } from '../../src/application/auth/services/login.service';
import { LogoutService } from '../../src/application/auth/services/logout.service';
import { RefreshTokenService } from '../../src/application/auth/services/refresh-token.service';
import { LoginThrottlerGuard } from '../../src/infrastructure/auth/guards/login-throttler.guard';

describe('ATL-0310 — Login Rate Limiting', () => {
  let app: NestFastifyApplication;

  const loginService = {
    executar: jest
      .fn<
        () => Promise<{
          accessToken: string;
          refreshToken: string;
          usuario: {
            id: string;
            perfil: string;
            status: string;
          };
        }>
      >()
      .mockResolvedValue({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        usuario: {
          id: 'usuario-1',
          perfil: 'MPE',
          status: 'ATIVO',
        },
      }),
  };

  const logoutService = {
    executar: jest.fn(),
  };

  const refreshTokenService = {
    executar: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([
          {
            ttl: 60_000,
            limit: 5,
          },
        ]),
      ],
      controllers: [AuthController],
      providers: [
        LoginThrottlerGuard,
        {
          provide: LoginService,
          useValue: loginService,
        },
        {
          provide: LogoutService,
          useValue: logoutService,
        },
        {
          provide: RefreshTokenService,
          useValue: refreshTokenService,
        },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter({
        trustProxy: true,
      }),
    );

    await app.register(fastifyCookie);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  async function login(email: string, ip?: string) {
    return app.inject({
      method: 'POST',
      url: '/auth/login',
      remoteAddress: ip,
      payload: {
        email,
        senha: 'senha123',
      },
    });
  }

  it('deve permitir tentativas abaixo do limite', async () => {
    const response1 = await login('abaixo-1@email.com', '10.0.0.1');
    const response2 = await login('abaixo-2@email.com', '10.0.0.1');

    expect(response1.statusCode).toBe(201);
    expect(response2.statusCode).toBe(201);
  });

  it('deve permitir exatamente o limite de 5 tentativas', async () => {
    const respostas = [];

    for (let i = 0; i < 5; i++) {
      respostas.push(
        await login(`limite-${i}@email.com`, '10.0.0.2'),
      );
    }

    expect(
      respostas.every((resposta) => resposta.statusCode === 201),
    ).toBe(true);
  });

  it('deve bloquear a 6ª tentativa dentro da janela', async () => {
    const email = 'excede@email.com';

    for (let i = 0; i < 5; i++) {
      const resposta = await login(email, '10.0.0.3');

      expect(resposta.statusCode).toBe(201);
    }

    const sextaTentativa = await login(email, '10.0.0.3');

    expect(sextaTentativa.statusCode).toBe(429);
  });

  it('deve permitir nova tentativa após a expiração da janela', async () => {
    const guard = app.get(LoginThrottlerGuard);

    const request = {
      body: {
        email: 'janela-expirada@email.com',
      },
      ip: '10.0.0.60',
      ips: [],
    };

    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    };

    const tracker = await (guard as any).getTracker(request);
    const key = (guard as any).generateKey(
      context,
      tracker,
      'default',
    );

    const storage = (guard as any).storageService;

    expect(storage).toBeDefined();

    await storage.increment(key, 100, 5, 0, 'default');

    await new Promise((resolve) => setTimeout(resolve, 150));

    const resultado = await storage.increment(
      key,
      100,
      5,
      0,
      'default',
    );

    expect(resultado.totalHits).toBe(1);
  });

  it('deve usar uma chave diferente para IPs diferentes', async () => {
    const email = 'ip-diferente@email.com';

    for (let i = 0; i < 5; i++) {
      const resposta = await login(email, '10.0.0.10');

      expect(resposta.statusCode).toBe(201);
    }

    const mesmaContaOutroIp = await login(
      email,
      '10.0.0.11',
    );

    expect(mesmaContaOutroIp.statusCode).toBe(201);
  });

  it('deve usar uma chave diferente para identificadores diferentes', async () => {
    const ip = '10.0.0.20';

    for (let i = 0; i < 5; i++) {
      const resposta = await login(
        'usuario-a@email.com',
        ip,
      );

      expect(resposta.statusCode).toBe(201);
    }

    const outroUsuario = await login(
      'usuario-b@email.com',
      ip,
    );

    expect(outroUsuario.statusCode).toBe(201);
  });

  it('deve aceitar IPv6 como identificador do cliente', async () => {
    const ipv6 = '2001:db8::1';

    const response = await login(
      'ipv6@email.com',
      ipv6,
    );

    expect(response.statusCode).toBe(201);
  });

  it('deve considerar o IP do cliente quando existe proxy confiável', async () => {
    const guard = app.get(LoginThrottlerGuard);

    const tracker = await (guard as any).getTracker({
      ip: '10.0.0.30',
      ips: ['192.168.1.100', '10.0.0.30'],
    });

    expect(tracker).toBe('192.168.1.100');
  });

  it('não deve colocar o e-mail puro na chave do rate limit', async () => {
    const guard = app.get(LoginThrottlerGuard);

    const email = 'usuario@email.com';

    const request = {
      body: {
        email,
      },
      ip: '10.0.0.40',
      ips: [],
    };

    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    };

    const tracker = await (guard as any).getTracker(request);

    const key = (guard as any).generateKey(
      context,
      tracker,
      'default',
    );

    const emailHash = createHash('sha256')
      .update(email)
      .digest('hex');

    expect(key).toContain(emailHash);
    expect(key).not.toContain(email);
    expect(key).toContain('login');
  });

  it('deve normalizar o e-mail antes de gerar a chave', async () => {
    const guard = app.get(LoginThrottlerGuard);

    const request = {
      body: {
        email: '  USUARIO@EMAIL.COM  ',
      },
      ip: '10.0.0.41',
      ips: [],
    };

    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    };

    const tracker = await (guard as any).getTracker(request);

    const key = (guard as any).generateKey(
      context,
      tracker,
      'default',
    );

    const expectedHash = createHash('sha256')
      .update('usuario@email.com')
      .digest('hex');

    expect(key).toContain(expectedHash);
    expect(key).not.toContain('USUARIO@EMAIL.COM');
    expect(key).not.toContain('  USUARIO@EMAIL.COM  ');
  });

  it('deve gerar trackers diferentes para IPs diferentes', async () => {
    const guard = app.get(LoginThrottlerGuard);

    const trackerA = await (guard as any).getTracker({
      ip: '10.0.0.50',
      ips: [],
    });

    const trackerB = await (guard as any).getTracker({
      ip: '10.0.0.51',
      ips: [],
    });

    expect(trackerA).not.toBe(trackerB);
  });

  it('deve tratar falha do store do rate limit', async () => {
    const increment = jest.fn<
      (
        key: string,
        ttl: number,
        limit: number,
        blockDuration: number,
        throttlerName: string,
      ) => Promise<{
        totalHits: number;
        timeToExpire: number;
        isBlocked: boolean;
        timeToBlockExpire: number;
      }>
    >();

    increment.mockRejectedValue(
      new Error('Falha no store do rate limit'),
    );

    const storageComFalha = {
      increment,
    } as unknown as ThrottlerStorage;

    const moduleRef = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot({
          throttlers: [
            {
              ttl: 100,
              limit: 5,
            },
          ],
          storage: storageComFalha,
        }),
      ],
      controllers: [AuthController],
      providers: [
        LoginThrottlerGuard,
        {
          provide: LoginService,
          useValue: loginService,
        },
        {
          provide: LogoutService,
          useValue: logoutService,
        },
        {
          provide: RefreshTokenService,
          useValue: refreshTokenService,
        },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const testApp =
      moduleRef.createNestApplication<NestFastifyApplication>(
        new FastifyAdapter({
          trustProxy: true,
        }),
      );

    await testApp.register(fastifyCookie);
    await testApp.init();

    try {
      const resposta = await testApp.inject({
        method: 'POST',
        url: '/auth/login',
        remoteAddress: '10.0.0.70',
        payload: {
          email: 'store-falha@email.com',
          senha: 'senha123',
        },
      });

      expect(increment).toHaveBeenCalled();

      /*
       * A falha do storage não deve ser confundida
       * com uma resposta 429 de limite excedido.
       */
      expect(resposta.statusCode).not.toBe(429);
    } finally {
      await testApp.close();
    }
  });
});