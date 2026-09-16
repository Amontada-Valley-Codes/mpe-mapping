import { jest } from '@jest/globals';
import {
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { AuthGuard } from '../../src/infrastructure/auth/guards/auth.guard';
import type { AccessTokenVerifier } from '../../src/application/auth/ports/access-token-verifier';
import { Perfil } from '../../src/domain/enums';

describe('AuthGuard - ATL-0307', () => {
  let guard: AuthGuard;

  let verificar: jest.MockedFunction<
    AccessTokenVerifier['verificar']
  >;

  let request: FastifyRequest;

  let context: ExecutionContext;

  beforeEach(() => {
    verificar = jest
      .fn<AccessTokenVerifier['verificar']>()
      .mockResolvedValue({
        sub: 'usr_01',
        perfil: Perfil.MPE,
      });

    guard = new AuthGuard({
      verificar,
    });

    request = {
        cookies: {
            access_token: 'access-token-valido',
        },
    } as unknown as FastifyRequest;

    context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as ExecutionContext;
  });

  it('deve permitir acesso com access token válido', async () => {
    await expect(
      guard.canActivate(context),
    ).resolves.toBe(true);
  });

  it('deve colocar o usuário autenticado em request.user', async () => {
    await guard.canActivate(context);

    expect(request.user).toEqual({
      id: 'usr_01',
      perfil: Perfil.MPE,
    });
  });

  it('deve verificar o access token recebido no cookie', async () => {
    await guard.canActivate(context);

    expect(verificar).toHaveBeenCalledTimes(1);

    expect(verificar).toHaveBeenCalledWith(
      'access-token-valido',
    );
  });

  it('deve rejeitar quando o access token não existe', async () => {
    request.cookies = {};

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(
      new UnauthorizedException(
        'Access token não informado.',
      ),
    );

    expect(verificar).not.toHaveBeenCalled();
  });

  it('deve rejeitar quando o access token é inválido', async () => {
    verificar.mockRejectedValueOnce(
      new Error('Token inválido'),
    );

    await expect(
      guard.canActivate(context),
    ).rejects.toThrow(
      new UnauthorizedException(
        'Access token inválido.',
      ),
    );
  });
});