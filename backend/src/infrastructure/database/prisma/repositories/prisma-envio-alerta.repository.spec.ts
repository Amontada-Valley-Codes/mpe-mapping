import { describe, expect, it, jest } from '@jest/globals';

jest.mock('../prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { ERRO_ENVIO_ALERTA_MAX } from '../../../../domain/repositories/envio-alerta.repository';
import { PrismaEnvioAlertaRepository } from './prisma-envio-alerta.repository';

function mockAsync<T>(valor: T) {
  return jest.fn<(args: unknown) => Promise<T>>().mockResolvedValue(valor);
}

describe('PrismaEnvioAlertaRepository', () => {
  const itens = [
    { tipo: 'PRAZO_3_DIAS', chave: 'PRAZO_3_DIAS:A' },
    { tipo: 'RESUMO', chave: 'RESUMO:2026-10-28' },
  ] as const;

  function criarCenario() {
    const findMany = mockAsync([] as unknown[]);
    const updateMany = mockAsync({ count: 0 });
    const createMany = mockAsync({ count: 0 });

    const repositorio = new PrismaEnvioAlertaRepository({
      envioAlerta: { findMany, updateMany, createMany },
    } as never);

    return { repositorio, findMany, updateMany, createMany };
  }

  describe('chavesJaEnviadas', () => {
    it('deve considerar apenas envios com status ENVIADO', async () => {
      const { repositorio, findMany } = criarCenario();
      findMany.mockResolvedValue([{ chave: 'PRAZO_3_DIAS:A' }]);

      await expect(
        repositorio.chavesJaEnviadas('empresa-1', [
          'PRAZO_3_DIAS:A',
          'PRAZO_1_DIA:A',
        ]),
      ).resolves.toEqual(new Set(['PRAZO_3_DIAS:A']));

      expect(findMany).toHaveBeenCalledWith({
        where: {
          empresaId: 'empresa-1',
          chave: { in: ['PRAZO_3_DIAS:A', 'PRAZO_1_DIA:A'] },
          status: 'ENVIADO',
        },
        select: { chave: true },
      });
    });

    it('não deve consultar o banco sem chaves', async () => {
      const { repositorio, findMany } = criarCenario();

      await expect(
        repositorio.chavesJaEnviadas('empresa-1', []),
      ).resolves.toEqual(new Set());

      expect(findMany).not.toHaveBeenCalled();
    });
  });

  describe('registrarEnvios', () => {
    it('deve promover só linhas FALHOU e inserir as que faltam, nessa ordem', async () => {
      const { repositorio, updateMany, createMany } = criarCenario();

      await repositorio.registrarEnvios('empresa-1', [...itens]);

      const [argsUpdate] = updateMany.mock.calls[0] as [
        { where: unknown; data: Record<string, unknown> },
      ];

      expect(argsUpdate.where).toEqual({
        empresaId: 'empresa-1',
        chave: { in: ['PRAZO_3_DIAS:A', 'RESUMO:2026-10-28'] },
        status: 'FALHOU',
      });
      expect(argsUpdate.data).toMatchObject({
        status: 'ENVIADO',
        erro: null,
        tentativas: { increment: 1 },
      });

      const [argsCreate] = createMany.mock.calls[0] as [
        { data: Array<Record<string, unknown>>; skipDuplicates: boolean },
      ];

      expect(argsCreate.skipDuplicates).toBe(true);
      expect(argsCreate.data).toHaveLength(2);
      expect(argsCreate.data[0]).toMatchObject({
        empresaId: 'empresa-1',
        tipo: 'PRAZO_3_DIAS',
        chave: 'PRAZO_3_DIAS:A',
        status: 'ENVIADO',
      });

      expect(updateMany.mock.invocationCallOrder[0]).toBeLessThan(
        createMany.mock.invocationCallOrder[0],
      );
    });

    it('não deve acessar o banco sem itens', async () => {
      const { repositorio, updateMany, createMany } = criarCenario();

      await repositorio.registrarEnvios('empresa-1', []);

      expect(updateMany).not.toHaveBeenCalled();
      expect(createMany).not.toHaveBeenCalled();
    });
  });

  describe('registrarFalha', () => {
    it('deve somar tentativa só nas linhas FALHOU e inserir as novas como FALHOU', async () => {
      const { repositorio, updateMany, createMany } = criarCenario();

      await repositorio.registrarFalha('empresa-1', [...itens], 'Timeout');

      const [argsUpdate] = updateMany.mock.calls[0] as [
        { where: Record<string, unknown>; data: unknown },
      ];

      expect(argsUpdate.where).toMatchObject({ status: 'FALHOU' });
      expect(argsUpdate.data).toEqual({
        erro: 'Timeout',
        tentativas: { increment: 1 },
      });

      const [argsCreate] = createMany.mock.calls[0] as [
        { data: Array<Record<string, unknown>>; skipDuplicates: boolean },
      ];

      expect(argsCreate.skipDuplicates).toBe(true);
      expect(argsCreate.data[1]).toMatchObject({
        tipo: 'RESUMO',
        chave: 'RESUMO:2026-10-28',
        status: 'FALHOU',
        erro: 'Timeout',
      });

      expect(updateMany.mock.invocationCallOrder[0]).toBeLessThan(
        createMany.mock.invocationCallOrder[0],
      );
    });

    it('deve cortar o erro no tamanho da coluna', async () => {
      const { repositorio, createMany } = criarCenario();

      await repositorio.registrarFalha(
        'empresa-1',
        [...itens],
        'x'.repeat(ERRO_ENVIO_ALERTA_MAX + 50),
      );

      const [args] = createMany.mock.calls[0] as [
        { data: Array<{ erro: string }> },
      ];

      expect(args.data[0].erro).toHaveLength(ERRO_ENVIO_ALERTA_MAX);
    });

    it('não deve acessar o banco sem itens', async () => {
      const { repositorio, updateMany, createMany } = criarCenario();

      await repositorio.registrarFalha('empresa-1', [], 'erro');

      expect(updateMany).not.toHaveBeenCalled();
      expect(createMany).not.toHaveBeenCalled();
    });
  });
});
