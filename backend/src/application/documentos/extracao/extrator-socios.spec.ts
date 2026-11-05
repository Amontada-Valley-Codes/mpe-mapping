import { ExtratorSocios } from './extrator-socios';

describe('ExtratorSocios', () => {
    const extrator = new ExtratorSocios();

    it('deve extrair e normalizar os nomes dos sócios', () => {
        const resultado = extrator.extrair([
            'João da Silva',
            'Maria de Souza',
        ]);

        expect(resultado).toEqual([
            {
                valorOriginal: 'João da Silva',
                valorNormalizado: 'JOAO DA SILVA',
            },
            {
                valorOriginal: 'Maria de Souza',
                valorNormalizado: 'MARIA DE SOUZA',
            },
        ]);
    });

    it('deve preservar o nome original', () => {
        const resultado = extrator.extrair([
            'José Antônio da Silva',
        ]);

        expect(resultado[0].valorOriginal).toBe(
            'José Antônio da Silva',
        );
    });

    it('deve retornar lista vazia quando não houver sócios', () => {
        expect(extrator.extrair([])).toEqual([]);
    });
});