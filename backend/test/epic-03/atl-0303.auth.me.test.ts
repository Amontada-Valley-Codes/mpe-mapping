import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from '../../src/presentation/auth/auth.controller';
import { LoginService } from '../../src/application/auth/services/login.service';
import { LogoutService } from '../../src/application/auth/services/logout.service';

describe('AuthController - Me', () => {
  let controller: AuthController;

  const loginService = {
    executar: jest.fn(),
  };

  const logoutService = {
    executar: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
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
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('deve retornar os dados do usuário autenticado', async () => {
    const request = {
      user: {
        id: 'usr_01',
        perfil: 'MPE',
      },
    };

    const resultado = await controller.me(request as any);

    expect(resultado).toEqual({
      data: {
        id: 'usr_01',
        perfil: 'MPE',
      },
    });
  });

  it('não deve retornar informações sensíveis do usuário', async () => {
    const request = {
      user: {
        id: 'usr_01',
        perfil: 'MPE',
      },
    };

    const resultado = await controller.me(request as any);

    expect(resultado.data).toEqual({
      id: 'usr_01',
      perfil: 'MPE',
    });

    expect(resultado.data).not.toHaveProperty('senha');
    expect(resultado.data).not.toHaveProperty('senhaHash');
    expect(resultado.data).not.toHaveProperty('accessToken');
    expect(resultado.data).not.toHaveProperty('refreshToken');
  });
});
