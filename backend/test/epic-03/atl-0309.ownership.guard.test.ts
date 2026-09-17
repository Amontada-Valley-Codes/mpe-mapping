import { jest } from '@jest/globals';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Perfil } from '../../src/domain/enums';
import { OwnershipGuard } from '../../src/infrastructure/auth/guards/ownership.guard';
import type { UnitOfWork } from '../../src/domain/repositories/unit-of-work';

describe('ATL-0309 — OwnershipGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  };

  const empresaOwnershipReader = {
    findOwnerCompanyId:
      jest.fn<(resourceId: string) => Promise<string | null>>(),
  };

  const documentoOwnershipReader = {
    findOwnerCompanyId:
      jest.fn<(resourceId: string) => Promise<string | null>>(),
  };

  const unitOfWork = {
    executar: jest.fn(),
  } as unknown as UnitOfWork;

  const buscarPorUsuarioId =
    jest.fn<(usuarioId: string) => Promise<{ id: string } | null>>();

  const guard = new OwnershipGuard(
    reflector as unknown as Reflector,
    empresaOwnershipReader,
    documentoOwnershipReader,
    unitOfWork,
  );

  const criarContexto = (
    user: { id: string; perfil: Perfil } | undefined,
    params: Record<string, string> = {},
    method = 'GET',
  ) => {
    return {
      switchToHttp: () => ({
        getRequest: () => ({
          user,
          params,
          method,
        }),
      }),
      getHandler: jest.fn(),
      getClass: jest.fn(),
    } as unknown as ExecutionContext;
  };

  beforeEach(() => {
    jest.clearAllMocks();

    reflector.getAllAndOverride.mockReturnValue('empresa');

    buscarPorUsuarioId.mockResolvedValue({
      id: 'empresa-a',
    });
  });

  it('deve permitir MPE acessar sua própria empresa', async () => {
    const usuario = {
      id: 'usuario-a',
      perfil: Perfil.MPE,
    };

    empresaOwnershipReader.findOwnerCompanyId.mockResolvedValue('empresa-a');

    (unitOfWork.executar as jest.Mock).mockImplementation(
      async (operacao: any) =>
        operacao({
          empresas: {
            buscarPorUsuarioId,
          },
        }),
    );

    const result = await guard.canActivate(
      criarContexto(usuario, {
        id: 'empresa-a',
      }),
    );

    expect(result).toBe(true);
  });

  it('deve negar MPE acessando empresa de outro MPE', async () => {
    const usuario = {
      id: 'usuario-a',
      perfil: Perfil.MPE,
    };

    empresaOwnershipReader.findOwnerCompanyId.mockResolvedValue('empresa-b');

    (unitOfWork.executar as jest.Mock).mockImplementation(
      async (operacao: any) =>
        operacao({
          empresas: {
            buscarPorUsuarioId,
          },
        }),
    );

    await expect(
      guard.canActivate(
        criarContexto(usuario, {
          id: 'empresa-b',
        }),
      ),
    ).rejects.toThrow();
  });

  it('deve negar MPE B acessando empresa A', async () => {
    const usuario = {
      id: 'usuario-b',
      perfil: Perfil.MPE,
    };

    empresaOwnershipReader.findOwnerCompanyId.mockResolvedValue('empresa-a');

    buscarPorUsuarioId.mockResolvedValue({
      id: 'empresa-b',
    });

    (unitOfWork.executar as jest.Mock).mockImplementation(
      async (operacao: any) =>
        operacao({
          empresas: {
            buscarPorUsuarioId,
          },
        }),
    );

    await expect(
      guard.canActivate(
        criarContexto(usuario, {
          id: 'empresa-a',
        }),
      ),
    ).rejects.toThrow();
  });

  it('deve negar MPE acessando documento de outra MPE', async () => {
    const usuario = {
      id: 'usuario-a',
      perfil: Perfil.MPE,
    };

    reflector.getAllAndOverride.mockReturnValue('documento');

    documentoOwnershipReader.findOwnerCompanyId.mockResolvedValue('empresa-b');

    buscarPorUsuarioId.mockResolvedValue({
      id: 'empresa-a',
    });

    (unitOfWork.executar as jest.Mock).mockImplementation(
      async (operacao: any) =>
        operacao({
          empresas: {
            buscarPorUsuarioId,
          },
        }),
    );

    await expect(
      guard.canActivate(
        criarContexto(usuario, {
          id: 'documento-b',
        }),
      ),
    ).rejects.toThrow();
  });

  it('deve negar PATCH de empresa de outra MPE', async () => {
    const usuario = {
      id: 'usuario-a',
      perfil: Perfil.MPE,
    };

    empresaOwnershipReader.findOwnerCompanyId.mockResolvedValue('empresa-b');

    buscarPorUsuarioId.mockResolvedValue({
      id: 'empresa-a',
    });

    (unitOfWork.executar as jest.Mock).mockImplementation(
      async (operacao: any) =>
        operacao({
          empresas: {
            buscarPorUsuarioId,
          },
        }),
    );

    await expect(
      guard.canActivate(
        criarContexto(
          usuario,
          {
            id: 'empresa-b',
          },
          'PATCH',
        ),
      ),
    ).rejects.toThrow();
  });

  it('deve negar DELETE de empresa de outra MPE', async () => {
    const usuario = {
      id: 'usuario-a',
      perfil: Perfil.MPE,
    };

    empresaOwnershipReader.findOwnerCompanyId.mockResolvedValue('empresa-b');

    buscarPorUsuarioId.mockResolvedValue({
      id: 'empresa-a',
    });

    (unitOfWork.executar as jest.Mock).mockImplementation(
      async (operacao: any) =>
        operacao({
          empresas: {
            buscarPorUsuarioId,
          },
        }),
    );

    await expect(
      guard.canActivate(
        criarContexto(
          usuario,
          {
            id: 'empresa-b',
          },
          'DELETE',
        ),
      ),
    ).rejects.toThrow();
  });

  it('deve negar quando o recurso não existe', async () => {
    const usuario = {
      id: 'usuario-a',
      perfil: Perfil.MPE,
    };

    empresaOwnershipReader.findOwnerCompanyId.mockResolvedValue(null);

    await expect(
      guard.canActivate(
        criarContexto(usuario, {
          id: 'empresa-inexistente',
        }),
      ),
    ).rejects.toThrow();
  });

  it('deve permitir ADMIN sem verificar ownership', async () => {
    const usuario = {
      id: 'admin',
      perfil: Perfil.ADMIN,
    };

    const result = await guard.canActivate(
      criarContexto(usuario, {
        id: 'empresa-b',
      }),
    );

    expect(result).toBe(true);

    expect(empresaOwnershipReader.findOwnerCompanyId).not.toHaveBeenCalled();

    expect(unitOfWork.executar).not.toHaveBeenCalled();
  });

  it('deve permitir GESTOR sem verificar ownership', async () => {
    const usuario = {
      id: 'gestor',
      perfil: Perfil.GESTOR,
    };

    const result = await guard.canActivate(
      criarContexto(usuario, {
        id: 'empresa-b',
      }),
    );

    expect(result).toBe(true);

    expect(empresaOwnershipReader.findOwnerCompanyId).not.toHaveBeenCalled();

    expect(unitOfWork.executar).not.toHaveBeenCalled();
  });
});
