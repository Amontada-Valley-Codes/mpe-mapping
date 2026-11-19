import { jest } from '@jest/globals';
import { Perfil, StatusUsuario } from '../../src/domain/enums';
import { RefreshTokenService } from '../../src/application/auth/services/refresh-token.service';
import type {
  RepositoriosTransacionais,
  UnitOfWork,
} from '../../src/domain/repositories/unit-of-work';
import type { RefreshTokenGenerator } from '../../src/application/auth/ports/refresh-token-generator';
import type { AccessTokenService } from '../../src/application/auth/ports/access-token-service';
import type { SessaoEntity } from '../../src/domain/entities/sessao.entity';
import type { UsuarioEntity } from '../../src/domain/entities/usuario.entity';

describe('RefreshTokenService - ATL-0306', () => {
  let service: RefreshTokenService;

  let gerarRefreshToken: jest.MockedFunction<RefreshTokenGenerator['gerar']>;

  let gerarAccessToken: jest.MockedFunction<AccessTokenService['gerar']>;

  let buscarPorId: jest.MockedFunction<
    (id: string) => Promise<UsuarioEntity | null>
  >;

  let buscarPorRefreshTokenHash: jest.MockedFunction<
    (refreshTokenHash: string) => Promise<SessaoEntity | null>
  >;

  let revogar: jest.MockedFunction<(id: string) => Promise<void>>;

  let criar: jest.MockedFunction<
    (input: {
      usuarioId: string;
      refreshTokenHash: string;
      expiraEm: Date;
    }) => Promise<SessaoEntity>
  >;

  const refreshToken = 'refresh-token-antigo';

  const novoRefreshToken = 'refresh-token-novo';

  const usuario: UsuarioEntity = {
    id: 'usr_01',
    nome: 'Usuário Teste',
    email: 'teste@email.com',
    emailNormalizado: 'teste@email.com',
    perfil: Perfil.MPE,
    status: StatusUsuario.ATIVO,
    primeiroAcessoPendente: false,
    inativadoEm: null,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
  };

  const sessao: SessaoEntity = {
    id: 'sessao_01',
    usuarioId: 'usr_01',
    refreshTokenHash: 'hash-do-refresh-token',
    expiraEm: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    revogadaEm: null,
    criadoEm: new Date(),
  };

  beforeEach(() => {
    gerarRefreshToken = jest
      .fn<RefreshTokenGenerator['gerar']>()
      .mockReturnValue(novoRefreshToken);

    gerarAccessToken = jest
      .fn<AccessTokenService['gerar']>()
      .mockResolvedValue('novo-access-token');

    buscarPorId = jest
      .fn<(id: string) => Promise<UsuarioEntity | null>>()
      .mockResolvedValue(usuario);

    buscarPorRefreshTokenHash = jest
      .fn<(refreshTokenHash: string) => Promise<SessaoEntity | null>>()
      .mockResolvedValue(sessao);

    revogar = jest
      .fn<(id: string) => Promise<void>>()
      .mockResolvedValue(undefined);

    criar = jest
      .fn<
        (input: {
          usuarioId: string;
          refreshTokenHash: string;
          expiraEm: Date;
        }) => Promise<SessaoEntity>
      >()
      .mockResolvedValue({
        ...sessao,
        id: 'sessao_02',
        refreshTokenHash: 'novo-hash',
      });

    const repositorios: RepositoriosTransacionais = {
      usuarios: {
        buscarPorId,
        buscarPorEmailNormalizado:
          jest.fn<
            (emailNormalizado: string) => Promise<UsuarioEntity | null>
          >(),

        buscarParaAutenticacao: jest.fn<
          (emailNormalizado: string) => Promise<{
            id: string;
            senhaHash: string;
            perfil: Perfil;
            status: StatusUsuario;
          } | null>
        >(),

        buscarParaAutenticacaoPorId:
          jest.fn<
            RepositoriosTransacionais['usuarios']['buscarParaAutenticacaoPorId']
          >(),

        trocarSenha:
          jest.fn<RepositoriosTransacionais['usuarios']['trocarSenha']>(),

        criar:
          jest.fn<
            (input: {
              nome: string;
              email: string;
              emailNormalizado: string;
              senhaHash: string;
              perfil: Perfil;
              status: StatusUsuario;
              primeiroAcessoPendente?: boolean;
            }) => Promise<UsuarioEntity>
          >(),

        atualizarStatus:
          jest.fn<
            (id: string, status: StatusUsuario) => Promise<UsuarioEntity>
          >(),
        listarParaAdmin: jest.fn<
          RepositoriosTransacionais['usuarios']['listarParaAdmin']
        >(),
      },

      empresas: {} as RepositoriosTransacionais['empresas'],

      documentos: {} as RepositoriosTransacionais['documentos'],

      auditorias: {} as RepositoriosTransacionais['auditorias'],

      sessoes: {
        criar,

        buscarPorId: jest
          .fn<(id: string) => Promise<SessaoEntity | null>>()
          .mockResolvedValue(null),

        buscarPorRefreshTokenHash,

        revogar,

        revogarTodasDoUsuario: jest
          .fn<(usuarioId: string) => Promise<void>>()
          .mockResolvedValue(undefined),
      },

      consultasCnpj: {
        registrar: async () => undefined,
        buscarUltimaPorEmpresa: async () => null,
      },

      decisoes: {} as never,

      notificacoesCadastro: {} as never,
      
      consentimentos: {} as never,

      tokensConfirmacaoEmail: {} as never,
      processamentos: {} as never,
      conferencias: {} as RepositoriosTransacionais['conferencias'],

      
    };

    const unitOfWork: UnitOfWork = {
      executar: async <T>(
        operacao: (repositorios: RepositoriosTransacionais) => Promise<T>,
      ): Promise<T> => {
        return operacao(repositorios);
      },
    };

    service = new RefreshTokenService(
      unitOfWork,
      {
        gerar: gerarRefreshToken,
      },
      {
        gerar: gerarAccessToken,
      },
    );
  });

  it('deve renovar uma sessão válida', async () => {
    const resultado = await service.executar({
      refreshToken,
    });

    expect(resultado).toEqual({
      accessToken: 'novo-access-token',
      refreshToken: novoRefreshToken,
    });
  });

  it('deve buscar a sessão pelo hash do refresh token', async () => {
    await service.executar({
      refreshToken,
    });

    expect(buscarPorRefreshTokenHash).toHaveBeenCalledTimes(1);

    expect(buscarPorRefreshTokenHash).toHaveBeenCalledWith(expect.any(String));
  });

  it('deve buscar o usuário da sessão', async () => {
    await service.executar({
      refreshToken,
    });

    expect(buscarPorId).toHaveBeenCalledTimes(1);

    expect(buscarPorId).toHaveBeenCalledWith(sessao.usuarioId);
  });

  it('deve revogar a sessão antiga', async () => {
    await service.executar({
      refreshToken,
    });

    expect(revogar).toHaveBeenCalledTimes(1);

    expect(revogar).toHaveBeenCalledWith(sessao.id);
  });

  it('deve gerar um novo refresh token', async () => {
    await service.executar({
      refreshToken,
    });

    expect(gerarRefreshToken).toHaveBeenCalledTimes(1);
  });

  it('deve criar uma nova sessão', async () => {
    await service.executar({
      refreshToken,
    });

    expect(criar).toHaveBeenCalledTimes(1);

    expect(criar).toHaveBeenCalledWith({
      usuarioId: usuario.id,
      refreshTokenHash: expect.any(String),
      expiraEm: expect.any(Date),
    });
  });

  it('deve gerar um novo access token', async () => {
    await service.executar({
      refreshToken,
    });

    expect(gerarAccessToken).toHaveBeenCalledWith({
      sub: 'usr_01',
      perfil: Perfil.MPE,
      sid: 'sessao_02',
    });
  });

  it('deve rejeitar refresh token inexistente', async () => {
    buscarPorRefreshTokenHash.mockResolvedValueOnce(null);

    const falha = service.executar({
      refreshToken,
    });

    await expect(falha).rejects.toThrow('Refresh token inválido.');
    await expect(falha).rejects.toMatchObject({
      code: 'SESSAO_INVALIDA',
      statusCode: 401,
    });

    expect(revogar).not.toHaveBeenCalled();

    expect(criar).not.toHaveBeenCalled();
  });

  it('deve rejeitar sessão revogada', async () => {
    buscarPorRefreshTokenHash.mockResolvedValueOnce({
      ...sessao,
      revogadaEm: new Date(),
    });

    await expect(
      service.executar({
        refreshToken,
      }),
    ).rejects.toThrow('Refresh token inválido.');

    expect(revogar).not.toHaveBeenCalled();

    expect(criar).not.toHaveBeenCalled();
  });

  it('deve rejeitar sessão expirada', async () => {
    buscarPorRefreshTokenHash.mockResolvedValueOnce({
      ...sessao,
      expiraEm: new Date(Date.now() - 1000),
    });

    await expect(
      service.executar({
        refreshToken,
      }),
    ).rejects.toThrow('Refresh token expirado.');

    expect(revogar).not.toHaveBeenCalled();

    expect(criar).not.toHaveBeenCalled();
  });

  it('deve rejeitar quando o usuário não existe', async () => {
    buscarPorId.mockResolvedValueOnce(null);

    await expect(
      service.executar({
        refreshToken,
      }),
    ).rejects.toThrow('Usuário não encontrado.');

    expect(revogar).not.toHaveBeenCalled();

    expect(criar).not.toHaveBeenCalled();
  });

  it('deve rejeitar usuário inativo', async () => {
    buscarPorId.mockResolvedValueOnce({
      ...usuario,
      status: StatusUsuario.INATIVO,
    });

    await expect(
      service.executar({
        refreshToken,
      }),
    ).rejects.toThrow('Usuário não pode renovar a sessão.');

    expect(revogar).not.toHaveBeenCalled();

    expect(criar).not.toHaveBeenCalled();
  });

  it('deve rejeitar usuário bloqueado', async () => {
    buscarPorId.mockResolvedValueOnce({
      ...usuario,
      status: StatusUsuario.BLOQUEADO,
    });

    await expect(
      service.executar({
        refreshToken,
      }),
    ).rejects.toThrow('Usuário não pode renovar a sessão.');

    expect(revogar).not.toHaveBeenCalled();

    expect(criar).not.toHaveBeenCalled();
  });

  it('deve rejeitar o uso do mesmo refresh token duas vezes', async () => {
    buscarPorRefreshTokenHash
      .mockResolvedValueOnce(sessao)
      .mockResolvedValueOnce({
        ...sessao,
        revogadaEm: new Date(),
      });

    const primeiraResposta = await service.executar({
      refreshToken,
    });

    expect(primeiraResposta).toEqual({
      accessToken: 'novo-access-token',
      refreshToken: novoRefreshToken,
    });

    await expect(
      service.executar({
        refreshToken,
      }),
    ).rejects.toThrow('Refresh token inválido.');

    expect(buscarPorRefreshTokenHash).toHaveBeenCalledTimes(2);
    expect(revogar).toHaveBeenCalledTimes(1);
    expect(criar).toHaveBeenCalledTimes(1);
  });

  it('deve rejeitar replay do refresh token antigo após a rotação', async () => {
    buscarPorRefreshTokenHash
      .mockResolvedValueOnce(sessao)
      .mockResolvedValueOnce({
        ...sessao,
        revogadaEm: new Date(),
      });

    const primeiraResposta = await service.executar({
      refreshToken,
    });

    expect(primeiraResposta.refreshToken).toBe(novoRefreshToken);

    await expect(
      service.executar({
        refreshToken,
      }),
    ).rejects.toThrow('Refresh token inválido.');

    expect(revogar).toHaveBeenCalledTimes(1);
    expect(criar).toHaveBeenCalledTimes(1);
    expect(gerarRefreshToken).toHaveBeenCalledTimes(1);
  });
});
