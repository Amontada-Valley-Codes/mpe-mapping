import {
    describe,
    expect,
    it,
    jest,
} from '@jest/globals';

jest.mock('../prisma.service', () => ({
    PrismaService: class PrismaService { },
}));

import { ResultadoConferencia } from '../../../../domain/enums';
import { PrismaConferenciaRepository } from './prisma-conferencia.repository';

describe('PrismaConferenciaRepository', () => {
    it('deve listar conferências de uma empresa ordenadas por data', async () => {
        const criadoEm = new Date('2026-10-30T10:00:00.000Z');

        const registros = [
            {
                id: 'conferencia-1',
                empresaId: 'empresa-1',
                documentoId: 'documento-1',
                campo: 'CNPJ',
                fonteReferencia: 'OPENCNPJ',
                fonteDocumento: 'CARTAO_CNPJ',
                valorReferencia: '12345678000190',
                valorExtraido: '12345678000190',
                resultado: ResultadoConferencia.COMPATIVEL,
                confianca: 0.99,
                detalhes: null,
                criadoEm,
            },
        ];

        const findMany = jest.fn(
            async (_args: unknown) => registros,
        );

        const prisma = {
            conferencia: {
                findMany,
            },
        };

        const repository = new PrismaConferenciaRepository(
            prisma as never,
        );

        const resultado = await repository.listarPorEmpresa(
            'empresa-1',
        );

        expect(findMany).toHaveBeenCalledWith({
            where: {
                empresaId: 'empresa-1',
            },
            orderBy: {
                criadoEm: 'asc',
            },
        });

        expect(resultado).toEqual(registros);
    });

    it('deve retornar uma lista vazia quando não houver conferências', async () => {
        const findMany = jest.fn(
            async (_args: unknown) => [],
        );

        const prisma = {
            conferencia: {
                findMany,
            },
        };

        const repository = new PrismaConferenciaRepository(
            prisma as never,
        );

        const resultado = await repository.listarPorEmpresa(
            'empresa-1',
        );

        expect(resultado).toEqual([]);

        expect(findMany).toHaveBeenCalledTimes(1);
    });
});