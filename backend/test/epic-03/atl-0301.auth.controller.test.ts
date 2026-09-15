import { Test, TestingModule } from '@nestjs/testing';

import type { FastifyReply } from 'fastify';

import { LoginService } from '../../src/application/auth/services/login.service';

import { AuthController } from '../../src/presentation/auth/auth.controller';

describe('AuthController', () => {
  let controller: AuthController;

  const loginService = {
    executar: jest.fn(),
  };

  const reply = {
    setCookie: jest.fn(),
  } as unknown as FastifyReply;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],

      providers: [
        {
          provide: LoginService,

          useValue: loginService,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);

    process.env.NODE_ENV = 'test';

    process.env.COOKIE_SAME_SITE = 'lax';
  });

  it('deve autenticar e retornar apenas os dados públicos do usuário', async () => {
    loginService.executar.mockResolvedValue({
      usuario: {
        id: 'usr_01',

        perfil: 'GESTOR',

        status: 'ATIVO',
      },

      accessToken: 'access-token-secreto',

      refreshToken: 'refresh-token-secreto',
    });

    const resultado = await controller.login(
      {
        email: 'gestor@atlas.test',

        senha: 'senha-segura',
      },

      reply,
    );

    expect(resultado).toEqual({
      data: {
        id: 'usr_01',

        perfil: 'GESTOR',

        status: 'ATIVO',
      },
    });

    expect(resultado).not.toHaveProperty('data.accessToken');

    expect(resultado).not.toHaveProperty('data.refreshToken');
  });

  it('deve enviar o access token em cookie HttpOnly', async () => {
    loginService.executar.mockResolvedValue({
      usuario: {
        id: 'usr_01',

        perfil: 'GESTOR',

        status: 'ATIVO',
      },

      accessToken: 'access-token-secreto',

      refreshToken: 'refresh-token-secreto',
    });

    await controller.login(
      {
        email: 'gestor@atlas.test',

        senha: 'senha-segura',
      },

      reply,
    );

    expect(reply.setCookie).toHaveBeenCalledWith(
      'access_token',

      'access-token-secreto',

      expect.objectContaining({
        httpOnly: true,

        secure: false,

        sameSite: 'lax',

        path: '/',
      }),
    );
  });

  it('deve enviar o refresh token em cookie HttpOnly', async () => {
    loginService.executar.mockResolvedValue({
      usuario: {
        id: 'usr_01',

        perfil: 'GESTOR',

        status: 'ATIVO',
      },

      accessToken: 'access-token-secreto',

      refreshToken: 'refresh-token-secreto',
    });

    await controller.login(
      {
        email: 'gestor@atlas.test',

        senha: 'senha-segura',
      },

      reply,
    );

    expect(reply.setCookie).toHaveBeenCalledWith(
      'refresh_token',

      'refresh-token-secreto',

      expect.objectContaining({
        httpOnly: true,

        secure: false,

        sameSite: 'lax',

        path: '/',
      }),
    );
  });

  it('deve usar Secure nos cookies em produção', async () => {
    process.env.NODE_ENV = 'production';

    loginService.executar.mockResolvedValue({
      usuario: {
        id: 'usr_01',

        perfil: 'GESTOR',

        status: 'ATIVO',
      },

      accessToken: 'access-token-secreto',

      refreshToken: 'refresh-token-secreto',
    });

    await controller.login(
      {
        email: 'gestor@atlas.test',

        senha: 'senha-segura',
      },

      reply,
    );

    expect(reply.setCookie).toHaveBeenCalledWith(
      'access_token',

      'access-token-secreto',

      expect.objectContaining({
        httpOnly: true,

        secure: true,
      }),
    );

    expect(reply.setCookie).toHaveBeenCalledWith(
      'refresh_token',

      'refresh-token-secreto',

      expect.objectContaining({
        httpOnly: true,

        secure: true,
      }),
    );
  });

  it('deve encaminhar as credenciais para o LoginService', async () => {
    loginService.executar.mockResolvedValue({
      usuario: {
        id: 'usr_01',

        perfil: 'MPE',

        status: 'PENDENTE',
      },

      accessToken: 'access-token',

      refreshToken: 'refresh-token',
    });

    await controller.login(
      {
        email: '  MPE@ATLAS.TEST  ',

        senha: 'senha-segura',
      },

      reply,
    );

    expect(loginService.executar).toHaveBeenCalledWith({
      email: '  MPE@ATLAS.TEST  ',

      senha: 'senha-segura',
    });
  });
});
