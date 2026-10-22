import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { jest } from '@jest/globals';
import { Perfil } from '../../src/domain/enums';
import { RolesGuard } from '../../src/infrastructure/auth/guards/roles.guard';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn(),
    } as any;

    guard = new RolesGuard(reflector);
  });

  function criarContexto(usuario?: { perfil: Perfil }): ExecutionContext {
    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({
          user: usuario,
        }),
      }),
    } as any;
  }

  it('deve permitir quando a rota não possui roles', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

    const context = criarContexto({
      perfil: Perfil.MPE,
    });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('deve permitir o perfil autorizado', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Perfil.ADMIN]);

    const context = criarContexto({
      perfil: Perfil.ADMIN,
    });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('deve negar o perfil não autorizado', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Perfil.ADMIN]);

    const context = criarContexto({
      perfil: Perfil.MPE,
    });

    expect(guard.canActivate(context)).toBe(false);
  });

  it('deve permitir qualquer um dos perfis autorizados', () => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValue([Perfil.ADMIN, Perfil.GESTOR]);

    const context = criarContexto({
      perfil: Perfil.GESTOR,
    });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('deve negar quando não existe usuário autenticado', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Perfil.ADMIN]);

    const context = criarContexto();

    expect(guard.canActivate(context)).toBe(false);
  });

  it('deve negar o perfil GESTOR em rota ADMIN', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Perfil.ADMIN]);

    const context = criarContexto({
      perfil: Perfil.GESTOR,
    });

    expect(guard.canActivate(context)).toBe(false);
  });

  it('deve negar o perfil MPE em rota ADMIN', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Perfil.ADMIN]);

    const context = criarContexto({
      perfil: Perfil.MPE,
    });

    expect(guard.canActivate(context)).toBe(false);
  });

  it('deve permitir ADMIN em rota ADMIN/GESTOR', () => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValue([Perfil.ADMIN, Perfil.GESTOR]);

    const context = criarContexto({
      perfil: Perfil.ADMIN,
    });

    expect(guard.canActivate(context)).toBe(true);
  });

  it('deve negar quando o perfil não existe', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Perfil.ADMIN]);

    const context = criarContexto({
      perfil: 'PERFIL_INEXISTENTE' as Perfil,
    });

    expect(guard.canActivate(context)).toBe(false);
  });
});
