import { describe, expect, it } from '@jest/globals';

import { ResultadoConferencia } from '../../domain/enums';
import { FakeConferenciaRepository } from './fake-conferencia.repository';

describe('FakeConferenciaRepository', () => {
    const criarConferencia = (
        id: string,
        empresaId: string,
        criadoEm: Date,
    ) => ({
        id,
        empresaId,
        documentoId: `documento-${id}`,
        campo: 'CNPJ',
        fonteReferencia: 'OPENCNPJ',
        fonteDocumento: 'CARTAO_CNPJ',
        valorReferencia: '12345678000190',
        valorExtraido: '12345678000190',
        resultado: ResultadoConferencia.COMPATIVEL,
        confianca: 0.99,
        detalhes: null,
        criadoEm,
    });

    it('deve listar somente conferências da empresa informada', async () => {
        const repositorio = new FakeConferenciaRepository();

        repositorio.conferencias = [
            criarConferencia('1', 'empresa-1', new Date()),
            criarConferencia('2', 'empresa-2', new Date()),
            criarConferencia('3', 'empresa-1', new Date()),
        ];

        const resultado = await repositorio.listarPorEmpresa('empresa-1');

        expect(resultado).toHaveLength(2);
        expect(resultado.every((item) => item.empresaId === 'empresa-1')).toBe(
            true,
        );
    });

    it('deve ordenar as conferências da mais antiga para a mais recente', async () => {
        const repositorio = new FakeConferenciaRepository();

        repositorio.conferencias = [
            criarConferencia('3', 'empresa-1', new Date('2026-10-30T12:00:00Z')),
            criarConferencia('1', 'empresa-1', new Date('2026-10-28T12:00:00Z')),
            criarConferencia('2', 'empresa-1', new Date('2026-10-29T12:00:00Z')),
        ];

        const resultado = await repositorio.listarPorEmpresa('empresa-1');

        expect(resultado.map((item) => item.id)).toEqual(['1', '2', '3']);
    });

    it('deve retornar uma lista vazia quando não houver conferências', async () => {
        const repositorio = new FakeConferenciaRepository();

        const resultado = await repositorio.listarPorEmpresa('empresa-1');

        expect(resultado).toEqual([]);
    });
});