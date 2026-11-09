import { ExtratorCpf } from './extrator-cpf';

describe('ExtratorCpf', () => {
    const extrator = new ExtratorCpf();

    it('deve extrair um CPF formatado', () => {
        const resultado = extrator.extrair(
            'CPF do sócio: 123.456.789-09',
        );

        expect(resultado).toEqual([
            {
                valorOriginal: '123.456.789-09',
                valorNormalizado: '12345678909',
            },
        ]);
    });

    it('deve extrair um CPF sem máscara', () => {
        const resultado = extrator.extrair(
            'CPF: 12345678909',
        );

        expect(resultado).toEqual([
            {
                valorOriginal: '12345678909',
                valorNormalizado: '12345678909',
            },
        ]);
    });

    it('deve extrair múltiplos CPFs', () => {
        const resultado = extrator.extrair(
            'Sócio 1: 123.456.789-09 Sócio 2: 987.654.321-00',
        );

        expect(resultado).toEqual([
            {
                valorOriginal: '123.456.789-09',
                valorNormalizado: '12345678909',
            },
            {
                valorOriginal: '987.654.321-00',
                valorNormalizado: '98765432100',
            },
        ]);
    });

    it('deve retornar vazio quando não houver CPF', () => {
        expect(
            extrator.extrair('Nenhum CPF foi encontrado.'),
        ).toEqual([]);
    });
});