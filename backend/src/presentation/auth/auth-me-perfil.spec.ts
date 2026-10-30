import type { FastifyRequest } from 'fastify';

import type { LoginService } from '../../application/auth/services/login.service';
import type { LogoutService } from '../../application/auth/services/logout.service';
import type { RefreshTokenService } from '../../application/auth/services/refresh-token.service';
import { Perfil, StatusUsuario } from '../../domain/enums';
import { FakeUnitOfWork } from '../../testing/fakes/fake-unit-of-work';
import { AuthController } from './auth.controller';

describe('AuthController.me com dados do perfil', () => {
  async function montar(codigoMunicipio?: string) {
    const unitOfWork = new FakeUnitOfWork();
    const usuario = await unitOfWork.usuarios.criar({
      nome: 'Joana',
      email: 'joana@email.com',
      emailNormalizado: 'joana@email.com',
      perfil: Perfil.CADASTRADO,
      status: StatusUsuario.ATIVO,
      senhaHash: 'hash-secreto',
      ...(codigoMunicipio ? { codigoMunicipio } : {}),
    });
    const controller = new AuthController(
      {} as LoginService,
      {} as LogoutService,
      {} as RefreshTokenService,
      unitOfWork,
    );
    const request = {
      user: { id: usuario.id, perfil: Perfil.CADASTRADO },
    } as unknown as FastifyRequest;
    return { controller, request, usuario };
  }

  it('devolve nome, e-mail, status e o município da conta grátis', async () => {
    const { controller, request, usuario } = await montar('2301000');
    await expect(controller.me(request)).resolves.toEqual({
      data: {
        id: usuario.id,
        perfil: Perfil.CADASTRADO,
        nome: 'Joana',
        email: 'joana@email.com',
        status: StatusUsuario.ATIVO,
        codigoMunicipio: '2301000',
      },
    });
  });

  it('não devolve a senha e omite o município quando não há', async () => {
    const { controller, request } = await montar();
    const { data } = await controller.me(request);
    expect(data).not.toHaveProperty('senhaHash');
    expect(data).not.toHaveProperty('codigoMunicipio');
  });
});
