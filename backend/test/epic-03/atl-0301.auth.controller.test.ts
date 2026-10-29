import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '../../src/infrastructure/auth/guards/auth.guard';
import { Test, TestingModule } from '@nestjs/testing';
import { jest } from '@jest/globals';
import {
  LoginService,
  LoginOutput,
} from '../../src/application/auth/services/login.service';
import { LogoutService } from '../../src/application/auth/services/logout.service';
import { RefreshTokenService } from '../../src/application/auth/services/refresh-token.service';
import { AuthController } from '../../src/presentation/auth/auth.controller';
import { ThrottlerModule } from '@nestjs/throttler';

describe('AuthController', () => {
  let controller: AuthController;

  const loginService = {
    executar:
      jest.fn<
        (input: { email: string; senha: string }) => Promise<LoginOutput>
      >(),
  };

  const logoutService = {
    executar: jest.fn(),
  };

  const refreshTokenService = {
    executar: jest.fn(),
  };

  const reply = {
    setCookie: jest.fn(),
    clearCookie: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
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
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AuthController>(AuthController);

    process.env.NODE_ENV = 'test';
    process.env.COOKIE_SAME_SITE = 'lax';
  });

  describe('login', () => {
    it('deve autenticar um usuário válido', async () => {
      loginService.executar.mockResolvedValue({
        usuario: {
          id: 'usr_01',
          perfil: 'MPE',
          status: 'ATIVO',
        },
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });

      const resultado = await controller.login(
        {
          email: 'usuario@email.com',
          senha: 'senha-secreta',
        } as any,
        reply as any,
      );

      expect(resultado).toEqual({
        data: {
          id: 'usr_01',
          perfil: 'MPE',
          status: 'ATIVO',
        },
      });
    });

    it('deve encaminhar as credenciais recebidas para o LoginService', async () => {
      loginService.executar.mockResolvedValue({
        usuario: {
          id: 'usr_01',
          perfil: 'MPE',
          status: 'ATIVO',
        },
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });

      await controller.login(
        {
          email: 'usuario@email.com',
          senha: 'senha-secreta',
        } as any,
        reply as any,
      );

      expect(loginService.executar).toHaveBeenCalledWith({
        email: 'usuario@email.com',
        senha: 'senha-secreta',
      });
    });

    it('deve retornar apenas os dados públicos do usuário', async () => {
      loginService.executar.mockResolvedValue({
        usuario: {
          id: 'usr_01',
          perfil: 'MPE',
          status: 'ATIVO',
        },
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });

      const resultado = await controller.login(
        {
          email: 'usuario@email.com',
          senha: 'senha-secreta',
        } as any,
        reply as any,
      );

      expect(resultado).toEqual({
        data: {
          id: 'usr_01',
          perfil: 'MPE',
          status: 'ATIVO',
        },
      });
    });

    it('não deve retornar o access token no JSON', async () => {
      loginService.executar.mockResolvedValue({
        usuario: {
          id: 'usr_01',
          perfil: 'MPE',
          status: 'ATIVO',
        },
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });

      const resultado = await controller.login(
        {
          email: 'usuario@email.com',
          senha: 'senha-secreta',
        } as any,
        reply as any,
      );

      expect(resultado.data).not.toHaveProperty('accessToken');
      expect(resultado.data).not.toHaveProperty('access_token');
    });

    it('não deve retornar o refresh token no JSON', async () => {
      loginService.executar.mockResolvedValue({
        usuario: {
          id: 'usr_01',
          perfil: 'MPE',
          status: 'ATIVO',
        },
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });

      const resultado = await controller.login(
        {
          email: 'usuario@email.com',
          senha: 'senha-secreta',
        } as any,
        reply as any,
      );

      expect(resultado.data).not.toHaveProperty('refreshToken');
      expect(resultado.data).not.toHaveProperty('refresh_token');
    });

    it('não deve retornar hash de senha no JSON', async () => {
      loginService.executar.mockResolvedValue({
        usuario: {
          id: 'usr_01',
          perfil: 'MPE',
          status: 'ATIVO',
        },
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });

      const resultado = await controller.login(
        {
          email: 'usuario@email.com',
          senha: 'senha-secreta',
        } as any,
        reply as any,
      );

      expect(resultado.data).not.toHaveProperty('senha');
      expect(resultado.data).not.toHaveProperty('senhaHash');
      expect(resultado.data).not.toHaveProperty('password');
      expect(resultado.data).not.toHaveProperty('passwordHash');
    });

    it('deve enviar o access token em cookie HttpOnly', async () => {
      loginService.executar.mockResolvedValue({
        usuario: {
          id: 'usr_01',
          perfil: 'MPE',
          status: 'ATIVO',
        },
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });

      await controller.login(
        {
          email: 'usuario@email.com',
          senha: 'senha-secreta',
        } as any,
        reply as any,
      );

      expect(reply.setCookie).toHaveBeenCalledWith(
        'access_token',
        'access-token',
        expect.objectContaining({
          httpOnly: true,
        }),
      );
    });

    it('deve enviar o refresh token em cookie HttpOnly', async () => {
      loginService.executar.mockResolvedValue({
        usuario: {
          id: 'usr_01',
          perfil: 'MPE',
          status: 'ATIVO',
        },
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });

      await controller.login(
        {
          email: 'usuario@email.com',
          senha: 'senha-secreta',
        } as any,
        reply as any,
      );

      expect(reply.setCookie).toHaveBeenCalledWith(
        'refresh_token',
        'refresh-token',
        expect.objectContaining({
          httpOnly: true,
        }),
      );
    });

    it('deve usar Secure em produção', async () => {
      process.env.NODE_ENV = 'production';

      loginService.executar.mockResolvedValue({
        usuario: {
          id: 'usr_01',
          perfil: 'MPE',
          status: 'ATIVO',
        },
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });

      await controller.login(
        {
          email: 'usuario@email.com',
          senha: 'senha-secreta',
        } as any,
        reply as any,
      );

      expect(reply.setCookie).toHaveBeenCalledWith(
        'access_token',
        'access-token',
        expect.objectContaining({
          secure: true,
        }),
      );

      expect(reply.setCookie).toHaveBeenCalledWith(
        'refresh_token',
        'refresh-token',
        expect.objectContaining({
          secure: true,
        }),
      );
    });

    it('não deve usar Secure fora de produção', async () => {
      process.env.NODE_ENV = 'test';

      loginService.executar.mockResolvedValue({
        usuario: {
          id: 'usr_01',
          perfil: 'MPE',
          status: 'ATIVO',
        },
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });

      await controller.login(
        {
          email: 'usuario@email.com',
          senha: 'senha-secreta',
        } as any,
        reply as any,
      );

      expect(reply.setCookie).toHaveBeenCalledWith(
        'access_token',
        'access-token',
        expect.objectContaining({
          secure: false,
        }),
      );

      expect(reply.setCookie).toHaveBeenCalledWith(
        'refresh_token',
        'refresh-token',
        expect.objectContaining({
          secure: false,
        }),
      );
    });

    it('deve configurar SameSite usando a configuração definida', async () => {
      process.env.COOKIE_SAME_SITE = 'strict';

      loginService.executar.mockResolvedValue({
        usuario: {
          id: 'usr_01',
          perfil: 'MPE',
          status: 'ATIVO',
        },
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });

      await controller.login(
        {
          email: 'usuario@email.com',
          senha: 'senha-secreta',
        } as any,
        reply as any,
      );

      expect(reply.setCookie).toHaveBeenCalledWith(
        'access_token',
        'access-token',
        expect.objectContaining({
          sameSite: 'strict',
        }),
      );

      expect(reply.setCookie).toHaveBeenCalledWith(
        'refresh_token',
        'refresh-token',
        expect.objectContaining({
          sameSite: 'strict',
        }),
      );
    });

    it('deve criar a sessão por meio do LoginService', async () => {
      loginService.executar.mockResolvedValue({
        usuario: {
          id: 'usr_01',
          perfil: 'MPE',
          status: 'ATIVO',
        },
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });

      await controller.login(
        {
          email: 'usuario@email.com',
          senha: 'senha-secreta',
        } as any,
        reply as any,
      );

      expect(loginService.executar).toHaveBeenCalledTimes(1);
      expect(loginService.executar).toHaveBeenCalledWith({
        email: 'usuario@email.com',
        senha: 'senha-secreta',
      });
    });

    it('deve propagar erro genérico de autenticação', async () => {
      loginService.executar.mockRejectedValue(
        new UnauthorizedException('Credenciais inválidas.'),
      );

      await expect(
        controller.login(
          {
            email: 'usuario@email.com',
            senha: 'senha-incorreta',
          } as any,
          reply as any,
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('deve propagar erro de body inválido', async () => {
      loginService.executar.mockRejectedValue(
        new BadRequestException('Dados de login inválidos.'),
      );

      await expect(
        controller.login(
          {
            email: '',
            senha: '',
          } as any,
          reply as any,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('logout', () => {
    it('deve revogar a sessão usando o refresh token do cookie', async () => {
      const request = {
        cookies: {
          refresh_token: 'refresh-token-secreto',
        },
      };

      await controller.logout(request as any, reply as any);

      expect(logoutService.executar).toHaveBeenCalledWith({
        refreshToken: 'refresh-token-secreto',
      });
    });

    it('deve limpar o cookie de access token', async () => {
      const request = {
        cookies: {
          refresh_token: 'refresh-token-secreto',
        },
      };

      await controller.logout(request as any, reply as any);

      expect(reply.clearCookie).toHaveBeenCalledWith('access_token', {
        httpOnly: true,
        path: '/',
      });
    });

    it('deve limpar o cookie de refresh token', async () => {
      const request = {
        cookies: {
          refresh_token: 'refresh-token-secreto',
        },
      };

      await controller.logout(request as any, reply as any);

      expect(reply.clearCookie).toHaveBeenCalledWith('refresh_token', {
        httpOnly: true,
        path: '/',
      });
    });

    it('deve retornar mensagem de logout realizado com sucesso', async () => {
      const request = {
        cookies: {
          refresh_token: 'refresh-token-secreto',
        },
      };

      const resultado = await controller.logout(request as any, reply as any);

      expect(resultado).toEqual({
        data: {
          message: 'Logout realizado com sucesso.',
        },
      });
    });

    it('não deve chamar o LogoutService quando não houver refresh token', async () => {
      const request = {
        cookies: {},
      };

      await controller.logout(request as any, reply as any);

      expect(logoutService.executar).not.toHaveBeenCalled();
    });
  });
});
