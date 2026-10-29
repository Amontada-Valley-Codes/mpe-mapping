import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';

import type { AccessTokenVerifier } from '../../src/application/auth/ports/access-token-verifier';
import { EscopoSessao, Perfil, StatusUsuario } from '../../src/domain/enums';
import { AuthGuard } from '../../src/infrastructure/auth/guards/auth.guard';
import { AlertasController } from '../../src/presentation/alertas/alertas.controller';
import { FakeUnitOfWork } from '../../src/testing/fakes/fake-unit-of-work';

const NOMES_DOS_HANDLERS = [
  'consultar',
  'atualizar',
  'listar',
  'acompanhar',
  'deixarDeAcompanharOportunidade',
] as const;

// Lidos por nome para não referenciar métodos soltos da classe.
const handlers = NOMES_DOS_HANDLERS.map(
  (nome) =>
    [
      nome,
      Reflect.get(AlertasController.prototype, nome) as (
        ...args: never[]
      ) => unknown,
    ] as const,
);

describe('AuthGuard nas rotas de alertas - ATL-0506', () => {
  let unitOfWork: FakeUnitOfWork;
  let verificar: jest.MockedFunction<AccessTokenVerifier['verificar']>;
  let guard: AuthGuard;
  let request: FastifyRequest;

  function contexto(handler: (...args: never[]) => unknown): ExecutionContext {
    return {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => handler,
      getClass: () => AlertasController,
    } as unknown as ExecutionContext;
  }

  async function prepararSessao(status: StatusUsuario, escopo?: EscopoSessao) {
    const usuario = await unitOfWork.usuarios.criar({
      nome: 'Usuário Teste',
      email: 'usuario@teste.com',
      emailNormalizado: 'usuario@teste.com',
      senhaHash: 'hash',
      perfil: Perfil.MPE,
      status,
    });

    const sessao = await unitOfWork.sessoes.criar({
      usuarioId: usuario.id,
      refreshTokenHash: 'hash-refresh',
      expiraEm: new Date(Date.now() + 60_000),
    });

    verificar.mockResolvedValue({
      sub: usuario.id,
      perfil: Perfil.MPE,
      sid: sessao.id,
      ...(escopo ? { escopo } : {}),
    });

    return usuario;
  }

  beforeEach(() => {
    unitOfWork = new FakeUnitOfWork();
    verificar = jest.fn<AccessTokenVerifier['verificar']>();
    guard = new AuthGuard({ verificar }, unitOfWork, new Reflector());
    request = {
      cookies: { access_token: 'token' },
    } as unknown as FastifyRequest;
  });

  it.each(handlers)(
    'deve bloquear a sessão limitada ao cadastro em %s',
    async (_nome, handler) => {
      await prepararSessao(StatusUsuario.PENDENTE, EscopoSessao.CADASTRO);

      await expect(guard.canActivate(contexto(handler))).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    },
  );

  it.each(handlers)(
    'deve liberar a sessão completa de usuário ativo em %s',
    async (_nome, handler) => {
      await prepararSessao(StatusUsuario.ATIVO);

      await expect(guard.canActivate(contexto(handler))).resolves.toBe(true);
    },
  );

  it.each(handlers)(
    'deve recusar quem não tem sessão em %s',
    async (_nome, handler) => {
      request = { cookies: {} } as unknown as FastifyRequest;

      await expect(guard.canActivate(contexto(handler))).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    },
  );
});
