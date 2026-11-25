import { jest } from '@jest/globals';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';
import { AuthGuard } from '../../src/infrastructure/auth/guards/auth.guard';
import type { AccessTokenVerifier } from '../../src/application/auth/ports/access-token-verifier';
import type { SessaoRepository } from '../../src/domain/repositories/sessao.repository';
import type {
  RepositoriosTransacionais,
  UnitOfWork,
} from '../../src/domain/repositories/unit-of-work';
import type { SessaoEntity } from '../../src/domain/entities/sessao.entity';
import type { UsuarioRepository } from '../../src/domain/repositories/usuario.repository';
import type { UsuarioEntity } from '../../src/domain/entities/usuario.entity';
import { Perfil, StatusUsuario } from '../../src/domain/enums';

describe('AuthGuard - ATL-0307', () => {
  let guard: AuthGuard;

  let verificar: jest.MockedFunction<AccessTokenVerifier['verificar']>;

  let request: FastifyRequest;

  let context: ExecutionContext;

  const criar: jest.MockedFunction<SessaoRepository['criar']> = jest.fn();

  const buscarPorId: jest.MockedFunction<SessaoRepository['buscarPorId']> =
    jest.fn();

  const buscarPorRefreshTokenHash: jest.MockedFunction<
    SessaoRepository['buscarPorRefreshTokenHash']
  > = jest.fn();

  const revogar: jest.MockedFunction<SessaoRepository['revogar']> = jest.fn();

  const revogarTodasDoUsuario: jest.MockedFunction<
    SessaoRepository['revogarTodasDoUsuario']
  > = jest.fn();

  const buscarUsuarioPorId: jest.MockedFunction<
    UsuarioRepository['buscarPorId']
  > = jest.fn();

  const sessaoRepository: SessaoRepository = {
    criar,
    buscarPorId,
    buscarPorRefreshTokenHash,
    revogar,
    revogarTodasDoUsuario,
  };

  const buscarPorEmailNormalizado: jest.MockedFunction<
    UsuarioRepository['buscarPorEmailNormalizado']
  > = jest.fn();

  const buscarParaAutenticacao: jest.MockedFunction<
    UsuarioRepository['buscarParaAutenticacao']
  > = jest.fn();

  const criarUsuario: jest.MockedFunction<UsuarioRepository['criar']> =
    jest.fn();

  const atualizarStatus: jest.MockedFunction<
    UsuarioRepository['atualizarStatus']
  > = jest.fn();

  const usuarioRepository: UsuarioRepository = {
    buscarPorId: buscarUsuarioPorId,
    buscarPorEmailNormalizado,
    buscarParaAutenticacao,
    buscarParaAutenticacaoPorId:
      jest.fn<UsuarioRepository['buscarParaAutenticacaoPorId']>(),
    trocarSenha: jest.fn<UsuarioRepository['trocarSenha']>(),
    criar: criarUsuario,
    atualizarStatus,
    listarParaAdmin: jest.fn<UsuarioRepository['listarParaAdmin']>(),
  };

  const unitOfWork: UnitOfWork = {
    async executar<T>(
      operacao: (repositorios: RepositoriosTransacionais) => Promise<T>,
    ): Promise<T> {
      return operacao({
        sessoes: sessaoRepository,
        usuarios: usuarioRepository,
        empresas: {} as RepositoriosTransacionais['empresas'],
        documentos: {} as RepositoriosTransacionais['documentos'],
        auditorias: {} as RepositoriosTransacionais['auditorias'],
        consentimentos: {} as never,
        tokensConfirmacaoEmail: {} as never,
        processamentos: {} as never,
        conferencias: {} as RepositoriosTransacionais['conferencias'],
        consultasCnpj: {
          registrar: async () => undefined,
          buscarUltimaPorEmpresa: async () => null,
        },
        decisoes: {} as never,
        notificacoesCadastro: {} as never,
      });
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();

    verificar = jest.fn<AccessTokenVerifier['verificar']>().mockResolvedValue({
      sub: 'usr_01',
      perfil: Perfil.MPE,
      sid: 'sessao_01',
    });

    const sessao: SessaoEntity = {
      id: 'sessao_01',
      usuarioId: 'usr_01',
      refreshTokenHash: 'hash',
      expiraEm: new Date(Date.now() + 60_000),
      revogadaEm: null,
      criadoEm: new Date(),
    };

    buscarPorId.mockResolvedValue(sessao);

    const usuario: UsuarioEntity = {
      id: 'usr_01',
      nome: 'Usuário Teste',
      email: 'usuario@teste.com',
      emailNormalizado: 'usuario@teste.com',
      perfil: Perfil.MPE,
      status: StatusUsuario.ATIVO,
      primeiroAcessoPendente: false,
      criadoEm: new Date(),
      atualizadoEm: new Date(),
      inativadoEm: null,
    };

    buscarUsuarioPorId.mockResolvedValue(usuario);

    guard = new AuthGuard({ verificar }, unitOfWork, new Reflector());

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
    await expect(guard.canActivate(context)).resolves.toBe(true);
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

    expect(verificar).toHaveBeenCalledWith('access-token-valido');
  });

  it('deve rejeitar quando o access token não existe', async () => {
    request.cookies = {};

    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('Access token não informado.'),
    );

    expect(verificar).not.toHaveBeenCalled();
  });

  it('deve rejeitar quando o access token é inválido', async () => {
    verificar.mockRejectedValueOnce(new Error('Token inválido'));

    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('Access token inválido.'),
    );
  });

  it('deve rejeitar quando a sessão não existe', async () => {
    buscarPorId.mockResolvedValueOnce(null);

    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('Sessão não encontrada.'),
    );

    expect(buscarPorId).toHaveBeenCalledWith('sessao_01');
  });

  it('deve rejeitar quando a sessão está expirada', async () => {
    const sessaoExpirada: SessaoEntity = {
      id: 'sessao_01',
      usuarioId: 'usr_01',
      refreshTokenHash: 'hash',
      expiraEm: new Date(Date.now() - 60_000),
      revogadaEm: null,
      criadoEm: new Date(Date.now() - 120_000),
    };

    buscarPorId.mockResolvedValueOnce(sessaoExpirada);

    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('Sessão expirada.'),
    );

    expect(buscarPorId).toHaveBeenCalledWith('sessao_01');
  });

  it('deve rejeitar quando a sessão está revogada', async () => {
    const sessaoRevogada: SessaoEntity = {
      id: 'sessao_01',
      usuarioId: 'usr_01',
      refreshTokenHash: 'hash',
      expiraEm: new Date(Date.now() + 60_000),
      revogadaEm: new Date(),
      criadoEm: new Date(Date.now() - 120_000),
    };

    buscarPorId.mockResolvedValueOnce(sessaoRevogada);

    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('Sessão revogada.'),
    );

    expect(buscarPorId).toHaveBeenCalledWith('sessao_01');
  });

  it('deve rejeitar quando o usuário está bloqueado', async () => {
    const usuarioBloqueado: UsuarioEntity = {
      id: 'usr_01',
      nome: 'Usuário Teste',
      email: 'usuario@teste.com',
      emailNormalizado: 'usuario@teste.com',
      perfil: Perfil.MPE,
      status: StatusUsuario.BLOQUEADO,
      primeiroAcessoPendente: false,
      criadoEm: new Date(),
      atualizadoEm: new Date(),
      inativadoEm: null,
    };

    buscarUsuarioPorId.mockResolvedValueOnce(usuarioBloqueado);

    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('Usuário bloqueado.'),
    );

    expect(buscarUsuarioPorId).toHaveBeenCalledWith('usr_01');
  });

  it('deve rejeitar quando o usuário está inativo', async () => {
    const usuarioInativo: UsuarioEntity = {
      id: 'usr_01',
      nome: 'Usuário Teste',
      email: 'usuario@teste.com',
      emailNormalizado: 'usuario@teste.com',
      perfil: Perfil.MPE,
      status: StatusUsuario.INATIVO,
      primeiroAcessoPendente: false,
      criadoEm: new Date(),
      atualizadoEm: new Date(),
      inativadoEm: new Date(),
    };

    buscarUsuarioPorId.mockResolvedValueOnce(usuarioInativo);

    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('Usuário inativo.'),
    );

    expect(buscarUsuarioPorId).toHaveBeenCalledWith('usr_01');
  });

  it('deve rejeitar quando o perfil do token é inválido', async () => {
    verificar.mockResolvedValueOnce({
      sub: 'usr_01',
      perfil: 'PERFIL_INVALIDO' as Perfil,
      sid: 'sessao_01',
    });

    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('Perfil inválido.'),
    );
  });
});
