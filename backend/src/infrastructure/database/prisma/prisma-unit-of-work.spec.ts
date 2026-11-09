import { describe, expect, it, jest } from '@jest/globals';
jest.mock('./prisma.service', () => ({
  PrismaService: class PrismaService {},
}));
import type { Prisma } from '../../../generated/prisma/client';
import { PrismaUnitOfWork } from './prisma-unit-of-work';

describe('PrismaUnitOfWork', () => {
  it('deve executar a operação dentro de uma única transação', async () => {
    const transaction = {
      usuario: {},
      empresa: {},
      documento: {},
      auditoria: {},
      consultaCnpj: {},
    } as unknown as Prisma.TransactionClient;

    const transactionMock = jest.fn(
      async (
        callback: (transaction: Prisma.TransactionClient) => Promise<string>,
      ) => {
        return callback(transaction);
      },
    );

    const prisma = {
      $transaction: transactionMock,
    };

    const unitOfWork = new PrismaUnitOfWork(prisma as never);

    const resultado = await unitOfWork.executar(async (repositorios) => {
      expect(repositorios.usuarios).toBeDefined();
      expect(repositorios.empresas).toBeDefined();
      expect(repositorios.documentos).toBeDefined();
      expect(repositorios.auditorias).toBeDefined();
      expect(repositorios.sessoes).toBeDefined();
      expect(repositorios.consultasCnpj).toBeDefined();

      return 'ok';
    });

    expect(resultado).toBe('ok');
    expect(transactionMock).toHaveBeenCalledTimes(1);
  });
});
