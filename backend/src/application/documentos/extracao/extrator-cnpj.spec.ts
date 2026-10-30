import { ExtratorCnpj } from './extrator-cnpj';

describe('ExtratorCnpj', () => {
    const extrator = new ExtratorCnpj();

    it('deve extrair um CNPJ formatado', () => {
        const resultado = extrator.extrair(
            'CNPJ da empresa: 11.222.333/0001-81',
        );

        expect(resultado).toEqual([
            {
                valorOriginal: '11.222.333/0001-81',
                valorNormalizado: '11222333000181',
            },
        ]);
    });

    it('deve extrair um CNPJ sem máscara', () => {
        const resultado = extrator.extrair('CNPJ: 11222333000181');

        expect(resultado).toEqual([
            {
                valorOriginal: '11222333000181',
                valorNormalizado: '11222333000181',
            },
        ]);
    });

    it('deve ignorar um CNPJ inválido', () => {
        const resultado = extrator.extrair(
            'CNPJ informado: 12.345.678/0001-00',
        );

        expect(resultado).toEqual([]);
    });

    it('deve extrair múltiplos CNPJs válidos', () => {
        const resultado = extrator.extrair(
            'Matriz: 11.222.333/0001-81 Filial: 11.222.333/0002-62',
        );

        expect(resultado).toEqual([
            {
                valorOriginal: '11.222.333/0001-81',
                valorNormalizado: '11222333000181',
            },
            {
                valorOriginal: '11.222.333/0002-62',
                valorNormalizado: '11222333000262',
            },
        ]);
    });

    it('deve retornar vazio quando não houver CNPJ', () => {
        expect(extrator.extrair('Nenhum CNPJ foi encontrado.')).toEqual([]);
    });
});