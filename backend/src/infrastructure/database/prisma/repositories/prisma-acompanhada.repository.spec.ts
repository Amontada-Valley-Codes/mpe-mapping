import { describe, expect, it, jest } from '@jest/globals';

jest.mock('../prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { PrismaAcompanhadaRepository } from './prisma-acompanhada.repository';

function mockAsync<T>(valor: T) {
  return jest.fn<(args: unknown) => Promise<T>>().mockResolvedValue(valor);
}

describe('PrismaAcompanhadaRepository', () => {
  const registro = {
    id: 'acomp-1',
    empresaId: 'empresa-1',
    numeroControlePncp: '07954480000179-1-025006/2026',
    criadoEm: new Date('2026-10-10T10:00:00Z'),
  };

  function criarRepositorio(delegate: Record<string, unknown>) {
    return new PrismaAcompanhadaRepository({
      oportunidadeAcompanhada: delegate,
    } as never);
  }

  it('deve adicionar de forma idempotente, por upsert sem atualizar nada', async () => {
    const upsert = mockAsync(registro);
    const repositorio = criarRepositorio({ upsert });

    await expect(
      repositorio.adicionar('empresa-1', registro.numeroControlePncp),
    ).resolves.toEqual(registro);

    expect(upsert).toHaveBeenCalledWith({
      where: {
        empresaId_numeroControlePncp: {
          empresaId: 'empresa-1',
          numeroControlePncp: registro.numeroControlePncp,
        },
      },
      create: {
        empresaId: 'empresa-1',
        numeroControlePncp: registro.numeroControlePncp,
      },
      update: {},
    });
  });

  it('deve remover com deleteMany, sem erro se não existir', async () => {
    const deleteMany = mockAsync({ count: 0 });
    const repositorio = criarRepositorio({ deleteMany });

    await expect(
      repositorio.remover('empresa-1', registro.numeroControlePncp),
    ).resolves.toBeUndefined();

    expect(deleteMany).toHaveBeenCalledWith({
      where: {
        empresaId: 'empresa-1',
        numeroControlePncp: registro.numeroControlePncp,
      },
    });
  });

  it('deve listar os números da empresa, mais recentes primeiro', async () => {
    const findMany = mockAsync([
      { numeroControlePncp: 'B' },
      { numeroControlePncp: 'A' },
    ]);
    const repositorio = criarRepositorio({ findMany });

    await expect(
      repositorio.listarNumerosPorEmpresa('empresa-1'),
    ).resolves.toEqual(['B', 'A']);

    expect(findMany).toHaveBeenCalledWith({
      where: { empresaId: 'empresa-1' },
      select: { numeroControlePncp: true },
      orderBy: { criadoEm: 'desc' },
    });
  });

  it('deve listar várias empresas numa única consulta', async () => {
    const findMany = mockAsync([registro]);
    const repositorio = criarRepositorio({ findMany });

    await expect(
      repositorio.listarPorEmpresas(['empresa-1', 'empresa-2']),
    ).resolves.toEqual([registro]);

    expect(findMany).toHaveBeenCalledTimes(1);
    expect(findMany).toHaveBeenCalledWith({
      where: { empresaId: { in: ['empresa-1', 'empresa-2'] } },
      orderBy: { criadoEm: 'desc' },
    });
  });

  it('não deve consultar o banco quando não há empresas', async () => {
    const findMany = mockAsync([]);
    const repositorio = criarRepositorio({ findMany });

    await expect(repositorio.listarPorEmpresas([])).resolves.toEqual([]);

    expect(findMany).not.toHaveBeenCalled();
  });
});
