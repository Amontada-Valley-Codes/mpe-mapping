import { Test, TestingModule } from '@nestjs/testing';
import { createHash } from 'node:crypto';
import { jest } from '@jest/globals';
import type { SessaoEntity } from '../../src/domain/entities/sessao.entity';
import { LogoutService } from '../../src/application/auth/services/logout.service';
import { UNIT_OF_WORK } from '../../src/application/auth/auth.tokens';

describe('LogoutService', () => {
  let service: LogoutService;

  const sessaoRepository = {
    buscarPorRefreshTokenHash:
      jest.fn<(refreshTokenHash: string) => Promise<SessaoEntity | null>>(),
    revogar: jest.fn<(id: string) => Promise<void>>(),
  };

  const unitOfWork = {
    executar: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    unitOfWork.executar.mockImplementation(async (operacao: any) =>
      operacao({
        sessoes: sessaoRepository,
      }),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LogoutService,
        {
          provide: UNIT_OF_WORK,
          useValue: unitOfWork,
        },
      ],
    }).compile();

    service = module.get<LogoutService>(LogoutService);
  });

  it('deve revogar a sessão associada ao refresh token', async () => {
    const refreshToken = 'refresh-token-secreto';

    const refreshTokenHash = createHash('sha256')
      .update(refreshToken, 'utf8')
      .digest('hex');

    sessaoRepository.buscarPorRefreshTokenHash.mockResolvedValue({
      id: 'sessao_01',
      usuarioId: 'usr_01',
      refreshTokenHash,
      expiraEm: new Date(Date.now() + 60_000),
      revogadaEm: null,
      criadoEm: new Date(),
    });

    await service.executar({
      refreshToken,
    });

    expect(
      sessaoRepository.buscarPorRefreshTokenHash,
    ).toHaveBeenCalledWith(refreshTokenHash);

    expect(sessaoRepository.revogar).toHaveBeenCalledWith('sessao_01');
  });

  it('não deve revogar quando a sessão não existe', async () => {
    const refreshToken = 'refresh-token-inexistente';

    sessaoRepository.buscarPorRefreshTokenHash.mockResolvedValue(null);

    await service.executar({
      refreshToken,
    });

    expect(
      sessaoRepository.buscarPorRefreshTokenHash,
    ).toHaveBeenCalledTimes(1);

    expect(sessaoRepository.revogar).not.toHaveBeenCalled();
  });

  it('não deve revogar uma sessão que já foi revogada', async () => {
    const refreshToken = 'refresh-token-secreto';

    sessaoRepository.buscarPorRefreshTokenHash.mockResolvedValue({
      id: 'sessao_01',
      usuarioId: 'usr_01',
      refreshTokenHash: 'hash',
      expiraEm: new Date(Date.now() + 60_000),
      revogadaEm: new Date(),
      criadoEm: new Date(),
    });

    await service.executar({
      refreshToken,
    });

    expect(
      sessaoRepository.buscarPorRefreshTokenHash,
    ).toHaveBeenCalledTimes(1);

    expect(sessaoRepository.revogar).not.toHaveBeenCalled();
  });

  it('deve executar o logout dentro da UnitOfWork', async () => {
    const refreshToken = 'refresh-token-secreto';

    sessaoRepository.buscarPorRefreshTokenHash.mockResolvedValue(null);

    await service.executar({
      refreshToken,
    });

    expect(unitOfWork.executar).toHaveBeenCalledTimes(1);
    expect(unitOfWork.executar).toHaveBeenCalledWith(
      expect.any(Function),
    );
  });

  it('deve permitir logout repetido sem tentar revogar novamente a sessão', async () => {
    const refreshToken = 'refresh-token-secreto';

    const refreshTokenHash = createHash('sha256')
      .update(refreshToken, 'utf8')
      .digest('hex');

    sessaoRepository.buscarPorRefreshTokenHash
      .mockResolvedValueOnce({
        id: 'sessao_01',
        usuarioId: 'usr_01',
        refreshTokenHash,
        expiraEm: new Date(Date.now() + 60_000),
        revogadaEm: null,
        criadoEm: new Date(),
      })
      .mockResolvedValueOnce({
        id: 'sessao_01',
        usuarioId: 'usr_01',
        refreshTokenHash,
        expiraEm: new Date(Date.now() + 60_000),
        revogadaEm: new Date(),
        criadoEm: new Date(),
      });

    await service.executar({
      refreshToken,
    });

    await service.executar({
      refreshToken,
    });

    expect(
      sessaoRepository.buscarPorRefreshTokenHash,
    ).toHaveBeenCalledTimes(2);

    expect(sessaoRepository.revogar).toHaveBeenCalledTimes(1);

    expect(sessaoRepository.revogar).toHaveBeenCalledWith(
      'sessao_01',
    );
  });

  it('não deve revogar novamente uma sessão após um segundo logout', async () => {
    const refreshToken = 'refresh-token-secreto';

    const refreshTokenHash = createHash('sha256')
      .update(refreshToken, 'utf8')
      .digest('hex');

    const sessaoRevogada: SessaoEntity = {
      id: 'sessao_01',
      usuarioId: 'usr_01',
      refreshTokenHash,
      expiraEm: new Date(Date.now() + 60_000),
      revogadaEm: new Date(),
      criadoEm: new Date(),
    };

    sessaoRepository.buscarPorRefreshTokenHash.mockResolvedValue(
      sessaoRevogada,
    );

    await service.executar({
      refreshToken,
    });

    await service.executar({
      refreshToken,
    });

    expect(sessaoRepository.revogar).not.toHaveBeenCalled();
  });
});