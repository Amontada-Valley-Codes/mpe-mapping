import { normalizarTexto } from './normalizar-texto';

describe('normalizarTexto', () => {
    it('deve remover acentos', () => {
        expect(normalizarTexto('Comércio de José')).toBe(
            'COMERCIO DE JOSE',
        );
    });

    it('deve converter letras minúsculas para maiúsculas', () => {
        expect(normalizarTexto('empresa exemplo')).toBe(
            'EMPRESA EXEMPLO',
        );
    });

    it('deve substituir pontuação por espaços', () => {
        expect(normalizarTexto('José & Filhos Ltda.')).toBe(
            'JOSE FILHOS LTDA',
        );
    });

    it('deve normalizar espaços repetidos', () => {
        expect(normalizarTexto('Empresa    Exemplo   Ltda')).toBe(
            'EMPRESA EXEMPLO LTDA',
        );
    });

    it('deve remover espaços no início e no fim', () => {
        expect(normalizarTexto('  Empresa Exemplo  ')).toBe(
            'EMPRESA EXEMPLO',
        );
    });

    it('deve preservar números', () => {
        expect(normalizarTexto('Rua 123')).toBe(
            'RUA 123',
        );
    });
});