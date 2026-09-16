import { jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { ThrottlerModule } from '@nestjs/throttler';
import fastifyCookie from '@fastify/cookie';
import { AuthController } from '../../src/presentation/auth/auth.controller';
import { LoginService } from '../../src/application/auth/services/login.service';
import { LogoutService } from '../../src/application/auth/services/logout.service';
import { RefreshTokenService } from '../../src/application/auth/services/refresh-token.service';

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

  beforeAll(async () => {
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
    }).compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );

    await app.register(fastifyCookie);

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('deve bloquear a 6ª tentativa de login dentro de 60 segundos', async () => {
    const respostas = [];

    for (let i = 0; i < 6; i++) {
      const resposta = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: {
          email: 'teste@email.com',
          senha: 'senha123',
        },
      });

      respostas.push(resposta);
    }

    expect(respostas[0].statusCode).toBe(201);
    expect(respostas[1].statusCode).toBe(201);
    expect(respostas[2].statusCode).toBe(201);
    expect(respostas[3].statusCode).toBe(201);
    expect(respostas[4].statusCode).toBe(201);

    expect(respostas[5].statusCode).toBe(429);
  });
});
