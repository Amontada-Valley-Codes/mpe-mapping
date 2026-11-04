import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';

import {
  escopoDaSessao,
  SESSAO_CADASTRO_EXPIRATION_MS,
} from '../../src/application/auth/sessao-cadastro';
import type { AccessTokenVerifier } from '../../src/application/auth/ports/access-token-verifier';
import { RefreshTokenService } from '../../src/application/auth/services/refresh-token.service';
import { EscopoSessao, Perfil, StatusUsuario } from '../../src/domain/enums';
import { JwtAccessTokenService } from '../../src/infrastructure/auth/jwt-access-token.service';
import { JwtAccessTokenVerifier } from '../../src/infrastructure/auth/jwt-access-token-verifier';
import { PermitirSessaoCadastro } from '../../src/infrastructure/auth/decorators/permitir-sessao-cadastro.decorator';
import { AuthGuard } from '../../src/infrastructure/auth/guards/auth.guard';
import { MpeCadastroController } from '../../src/presentation/mpe/mpe-cadastro.controller';
import { FakeUnitOfWork } from '../../src/testing/fakes/fake-unit-of-work';

async function criarUsuario(
  unitOfWork: FakeUnitOfWork,
  perfil: Perfil,
  status: StatusUsuario,
) {
  return unitOfWork.usuarios.criar({
    nome: 'Usuário Teste',
    email: 'usuario@teste.com',
    emailNormalizado: 'usuario@teste.com',
    senhaHash: 'hash',
    perfil,
    status,
  });
}

describe('escopoDaSessao - ATL-0505', () => {
  it.each([
    [Perfil.MPE, StatusUsuario.PENDENTE, EscopoSessao.CADASTRO],
    [Perfil.MPE, StatusUsuario.ATIVO, EscopoSessao.COMPLETO],
    [Perfil.ADMIN, StatusUsuario.PENDENTE, EscopoSessao.COMPLETO],
    [Perfil.GESTOR, StatusUsuario.PENDENTE, EscopoSessao.COMPLETO],
    [Perfil.ADMIN, StatusUsuario.ATIVO, EscopoSessao.COMPLETO],
  ])('perfil %s com status %s tem escopo %s', (perfil, status, esperado) => {
    expect(escopoDaSessao(perfil, status)).toBe(esperado);
  });
});

describe('JWT com escopo - ATL-0505', () => {
  const service = new JwtAccessTokenService();
  const verifier = new JwtAccessTokenVerifier();

  beforeEach(() => {
    process.env.JWT_SECRET = 'test-jwt-secret-123456789';
    process.env.JWT_ISSUER = 'test-api';
    process.env.JWT_AUDIENCE = 'test-client';
  });

  afterEach(() => {
    delete process.env.JWT_SECRET;
    delete process.env.JWT_ISSUER;
    delete process.env.JWT_AUDIENCE;
  });

  it('deve gravar e devolver o escopo CADASTRO', async () => {
    const token = await service.gerar({
      sub: 'usr_01',
      perfil: Perfil.MPE,
      sid: 'sessao_01',
      escopo: EscopoSessao.CADASTRO,
    });

    await expect(verifier.verificar(token)).resolves.toEqual({
      sub: 'usr_01',
      perfil: Perfil.MPE,
      sid: 'sessao_01',
      escopo: EscopoSessao.CADASTRO,
    });
  });

  it('não deve incluir escopo em tokens comuns', async () => {
    const token = await service.gerar({
      sub: 'usr_01',
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    });

    const verificado = await verifier.verificar(token);

    expect(verificado).not.toHaveProperty('escopo');
  });

  it('deve rejeitar um token com escopo desconhecido', async () => {
    const { SignJWT } = await import('jose');

    const token = await new SignJWT({
      perfil: Perfil.MPE,
      sid: 'sessao_01',
      escopo: 'SUPER',
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('usr_01')
      .setIssuer('test-api')
      .setAudience('test-client')
      .setExpirationTime('15m')
      .sign(new TextEncoder().encode('test-jwt-secret-123456789'));

    await expect(verifier.verificar(token)).rejects.toThrow(
      'Token com escopo inválido.',
    );
  });
});

describe('AuthGuard com sessão limitada - ATL-0505', () => {
  class RotasDeTeste {
    @PermitirSessaoCadastro()
    rotaDoCadastro() {}

    rotaComum() {}
  }

  let unitOfWork: FakeUnitOfWork;
  let verificar: jest.MockedFunction<AccessTokenVerifier['verificar']>;
  let guard: AuthGuard;
  let request: FastifyRequest;

  function contexto(handler: (...args: never[]) => unknown): ExecutionContext {
    return {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => handler,
      getClass: () => RotasDeTeste,
    } as unknown as ExecutionContext;
  }

  async function prepararSessao(
    perfil: Perfil,
    status: StatusUsuario,
    escopo?: EscopoSessao,
  ) {
    const usuario = await criarUsuario(unitOfWork, perfil, status);
    const sessao = await unitOfWork.sessoes.criar({
      usuarioId: usuario.id,
      refreshTokenHash: 'hash-refresh',
      expiraEm: new Date(Date.now() + 60_000),
    });

    verificar.mockResolvedValue({
      sub: usuario.id,
      perfil,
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

  it('deve liberar a sessão de cadastro nas rotas do fluxo de cadastro', async () => {
    const usuario = await prepararSessao(
      Perfil.MPE,
      StatusUsuario.PENDENTE,
      EscopoSessao.CADASTRO,
    );

    const instancia = new RotasDeTeste();

    await expect(
      guard.canActivate(contexto(instancia.rotaDoCadastro)),
    ).resolves.toBe(true);

    expect(request.user).toEqual({
      id: usuario.id,
      perfil: Perfil.MPE,
      escopo: EscopoSessao.CADASTRO,
    });
  });

  it('deve liberar a sessão de cadastro na rota real de confirmação', async () => {
    await prepararSessao(
      Perfil.MPE,
      StatusUsuario.PENDENTE,
      EscopoSessao.CADASTRO,
    );

    const handler = MpeCadastroController.prototype.confirmarRascunho;

    await expect(guard.canActivate(contexto(handler))).resolves.toBe(true);
  });

  it('não deve liberar a sessão de cadastro na rota que inicia o cadastro', async () => {
    await prepararSessao(
      Perfil.MPE,
      StatusUsuario.PENDENTE,
      EscopoSessao.CADASTRO,
    );

    const handler = MpeCadastroController.prototype.iniciarCadastro;

    await expect(guard.canActivate(contexto(handler))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('deve bloquear a sessão de cadastro fora do fluxo de cadastro', async () => {
    await prepararSessao(
      Perfil.MPE,
      StatusUsuario.PENDENTE,
      EscopoSessao.CADASTRO,
    );

    const instancia = new RotasDeTeste();

    await expect(
      guard.canActivate(contexto(instancia.rotaComum)),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(request.user).toBeUndefined();
  });

  it('deve manter a recusa de usuário pendente com sessão completa', async () => {
    await prepararSessao(Perfil.MPE, StatusUsuario.PENDENTE);

    const instancia = new RotasDeTeste();

    await expect(
      guard.canActivate(contexto(instancia.rotaDoCadastro)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('deve manter a recusa de usuário bloqueado com sessão de cadastro', async () => {
    await prepararSessao(
      Perfil.MPE,
      StatusUsuario.BLOQUEADO,
      EscopoSessao.CADASTRO,
    );

    const instancia = new RotasDeTeste();

    await expect(
      guard.canActivate(contexto(instancia.rotaDoCadastro)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('não deve restringir sessões completas de usuários ativos', async () => {
    await prepararSessao(Perfil.MPE, StatusUsuario.ATIVO);

    const instancia = new RotasDeTeste();

    await expect(
      guard.canActivate(contexto(instancia.rotaComum)),
    ).resolves.toBe(true);

    expect(request.user).not.toHaveProperty('escopo');
  });
});

describe('RefreshTokenService com escopo - ATL-0505', () => {
  function criarServico(unitOfWork: FakeUnitOfWork) {
    const accessTokenService = {
      gerar: jest
        .fn<(payload: unknown) => Promise<string>>()
        .mockResolvedValue('novo-access'),
    };

    const servico = new RefreshTokenService(
      unitOfWork,
      { gerar: () => 'novo-refresh' },
      accessTokenService,
    );

    return { servico, accessTokenService };
  }

  async function prepararRefresh(
    unitOfWork: FakeUnitOfWork,
    perfil: Perfil,
    status: StatusUsuario,
  ) {
    const usuario = await criarUsuario(unitOfWork, perfil, status);
    const { createHash } = await import('node:crypto');

    await unitOfWork.sessoes.criar({
      usuarioId: usuario.id,
      refreshTokenHash: createHash('sha256')
        .update('refresh-atual')
        .digest('hex'),
      expiraEm: new Date(Date.now() + 60_000),
    });

    return usuario;
  }

  it('deve manter o escopo CADASTRO e a validade curta para usuário pendente', async () => {
    const unitOfWork = new FakeUnitOfWork();
    const usuario = await prepararRefresh(
      unitOfWork,
      Perfil.MPE,
      StatusUsuario.PENDENTE,
    );
    const { servico, accessTokenService } = criarServico(unitOfWork);

    const antes = Date.now();
    await servico.executar({ refreshToken: 'refresh-atual' });
    const depois = Date.now();

    const novaSessao = unitOfWork.sessoes.sessoes[1];

    expect(accessTokenService.gerar).toHaveBeenCalledWith({
      sub: usuario.id,
      perfil: Perfil.MPE,
      sid: novaSessao.id,
      escopo: EscopoSessao.CADASTRO,
    });
    expect(novaSessao.expiraEm.getTime()).toBeGreaterThanOrEqual(
      antes + SESSAO_CADASTRO_EXPIRATION_MS,
    );
    expect(novaSessao.expiraEm.getTime()).toBeLessThanOrEqual(
      depois + SESSAO_CADASTRO_EXPIRATION_MS,
    );
  });

  it('deve emitir sessão completa quando o usuário já foi ativado', async () => {
    const unitOfWork = new FakeUnitOfWork();
    const usuario = await prepararRefresh(
      unitOfWork,
      Perfil.MPE,
      StatusUsuario.ATIVO,
    );
    const { servico, accessTokenService } = criarServico(unitOfWork);

    await servico.executar({ refreshToken: 'refresh-atual' });

    expect(accessTokenService.gerar).toHaveBeenCalledWith({
      sub: usuario.id,
      perfil: Perfil.MPE,
      sid: unitOfWork.sessoes.sessoes[1].id,
    });

    const duracao =
      unitOfWork.sessoes.sessoes[1].expiraEm.getTime() - Date.now();

    expect(duracao).toBeGreaterThan(SESSAO_CADASTRO_EXPIRATION_MS);
  });
});
