import { ExtratorRazaoSocial } from './extrator-razao-social';

describe('ExtratorRazaoSocial', () => {
    const extrator = new ExtratorRazaoSocial();

    it('deve preservar o valor original', () => {
        const resultado = extrator.extrair(
            'Comércio de José & Filhos Ltda.',
        );

        expect(resultado.valorOriginal).toBe(
            'Comércio de José & Filhos Ltda.',
        );
    });

    it('deve normalizar acentos, pontuação e espaços', () => {
        const resultado = extrator.extrair(
            'Comércio de José & Filhos Ltda.',
        );

        expect(resultado.valorNormalizado).toBe(
            'COMERCIO DE JOSE FILHOS LTDA',
        );
    });

    it('deve normalizar letras minúsculas', () => {
        const resultado = extrator.extrair(
            'empresa exemplo ltda',
        );

        expect(resultado.valorNormalizado).toBe(
            'EMPRESA EXEMPLO LTDA',
        );
    });

    it('deve normalizar espaços repetidos', () => {
        const resultado = extrator.extrair(
            'Empresa    Exemplo   Ltda',
        );

        expect(resultado.valorNormalizado).toBe(
            'EMPRESA EXEMPLO LTDA',
        );
    });
});