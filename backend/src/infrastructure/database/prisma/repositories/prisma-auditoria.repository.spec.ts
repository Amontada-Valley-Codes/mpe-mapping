import {
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

jest.mock('../prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import {
  PrismaAuditoriaRepository,
} from './prisma-auditoria.repository';

describe('PrismaAuditoriaRepository', () => {
  it('deve consultar auditorias com filtros, paginação e ordenação por data', async () => {
    const findMany = jest.fn(
      async (_args: unknown) => [],
    );

    const count = jest.fn(
      async (_args: unknown) => 25,
    );

    const prisma = {
      auditoria: {
        findMany,
        count,
      },
    };

    const repository =
      new PrismaAuditoriaRepository(
        prisma as never,
      );

    const resultado =
      await repository.listar({
        pagina: 2,
        limite: 10,

        entidade: 'Empresa',
        entidadeId: 'empresa-1',

        autorId: 'admin-1',
        requestId: 'request-1',
      });

    expect(findMany)
      .toHaveBeenCalledWith({
        where: {
          entidade: 'Empresa',
          entidadeId: 'empresa-1',
          autorId: 'admin-1',
          requestId: 'request-1',
        },

        orderBy: {
          criadoEm: 'desc',
        },

        skip: 10,
        take: 10,
      });

    expect(count)
      .toHaveBeenCalledWith({
        where: {
          entidade: 'Empresa',
          entidadeId: 'empresa-1',
          autorId: 'admin-1',
          requestId: 'request-1',
        },
      });

    expect(resultado)
      .toEqual({
        itens: [],
        pagina: 2,
        limite: 10,
        total: 25,
        totalPaginas: 3,
      });
  });

  it('deve normalizar página e limite', async () => {
    const findMany = jest.fn(
      async (_args: unknown) => [],
    );

    const count = jest.fn(
      async (_args: unknown) => 0,
    );

    const prisma = {
      auditoria: {
        findMany,
        count,
      },
    };

    const repository =
      new PrismaAuditoriaRepository(
        prisma as never,
      );

    const resultado =
      await repository.listar({
        pagina: 0,
        limite: 500,
      });

    expect(findMany)
      .toHaveBeenCalledWith({
        where: {},

        orderBy: {
          criadoEm: 'desc',
        },

        skip: 0,
        take: 100,
      });

    expect(count)
      .toHaveBeenCalledWith({
        where: {},
      });

    expect(resultado)
      .toEqual({
        itens: [],
        pagina: 1,
        limite: 100,
        total: 0,
        totalPaginas: 0,
      });
  });

  it('deve consultar vários alvos de uma vez (empresa e seus documentos)', async () => {
    const findMany = jest.fn(async (_args: unknown) => []);
    const count = jest.fn(async (_args: unknown) => 0);

    const repository = new PrismaAuditoriaRepository({
      auditoria: { findMany, count },
    } as never);

    await repository.listar({
      pagina: 1,
      limite: 20,
      alvos: [
        { entidade: 'Empresa', entidadeIds: ['empresa-1'] },
        { entidade: 'Documento', entidadeIds: ['doc-1', 'doc-2'] },
      ],
    });

    const where = {
      OR: [
        { entidade: 'Empresa', entidadeId: { in: ['empresa-1'] } },
        { entidade: 'Documento', entidadeId: { in: ['doc-1', 'doc-2'] } },
      ],
    };

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where }));
    expect(count).toHaveBeenCalledWith({ where });
  });

  it('não deve expor operações de update ou delete', () => {
    const prisma = {
      auditoria: {},
    };

    const repository =
      new PrismaAuditoriaRepository(
        prisma as never,
      );

    expect(
      'atualizar' in repository,
    ).toBe(false);

    expect(
      'deletar' in repository,
    ).toBe(false);

    expect(
      'update' in repository,
    ).toBe(false);

    expect(
      'delete' in repository,
    ).toBe(false);
  });
});