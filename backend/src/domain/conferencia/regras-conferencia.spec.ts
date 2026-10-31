import {
    compararCampo,
    compararIdentificador,
    compararNome,
} from './regras-conferencia';
import { ResultadoConferencia } from '../enums/resultado-conferencia.enum';

describe('regras de conferência', () => {
    describe('compararIdentificador', () => {
        it('deve considerar CNPJ igual quando os valores forem exatamente iguais', () => {
            const resultado = compararIdentificador(
                '12345678000195',
                '12345678000195',
            );

            expect(resultado.resultado).toBe(ResultadoConferencia.COMPATIVEL);
        });

        it('deve considerar CPF divergente quando os valores forem diferentes', () => {
            const resultado = compararIdentificador(
                '12345678901',
                '98765432100',
            );

            expect(resultado.resultado).toBe(ResultadoConferencia.DIVERGENTE);
        });

        it('deve considerar valor não encontrado quando o valor extraído não existir', () => {
            const resultado = compararIdentificador(
                '12345678000195',
                undefined,
            );

            expect(resultado.resultado).toBe(ResultadoConferencia.NAO_ENCONTRADO);
        });
    });

    describe('compararNome', () => {
        it('deve considerar nomes iguais quando os valores normalizados forem iguais', () => {
            const resultado = compararNome(
                'JOAO DA SILVA',
                'JOAO DA SILVA',
            );

            expect(resultado.resultado).toBe(ResultadoConferencia.COMPATIVEL);
        });

        it('deve enviar diferenças de nome para revisão', () => {
            const resultado = compararNome(
                'JOAO DA SILVA',
                'JOAO SILVA',
            );

            expect(resultado.resultado).toBe(
                ResultadoConferencia.PRECISA_REVISAO,
            );
        });
    });

    describe('compararCampo', () => {
        it('deve comparar CNPJ usando igualdade exata', () => {
            const resultado = compararCampo(
                'CNPJ',
                '12345678000195',
                '12345678000195',
            );

            expect(resultado.resultado).toBe(ResultadoConferencia.COMPATIVEL);
        });

        it('deve comparar CPF usando igualdade exata', () => {
            const resultado = compararCampo(
                'CPF',
                '12345678901',
                '12345678901',
            );

            expect(resultado.resultado).toBe(ResultadoConferencia.COMPATIVEL);
        });

        it('deve enviar divergência de razão social para revisão', () => {
            const resultado = compararCampo(
                'RAZAO_SOCIAL',
                'EMPRESA EXEMPLO LTDA',
                'EMPRESA EXEMPLO SA',
            );

            expect(resultado.resultado).toBe(
                ResultadoConferencia.PRECISA_REVISAO,
            );
        });

        it('deve enviar divergência de endereço para revisão', () => {
            const resultado = compararCampo(
                'LOGRADOURO',
                'AVENIDA SANTOS DUMONT',
                'AV SANTOS DUMONT',
            );

            expect(resultado.resultado).toBe(
                ResultadoConferencia.PRECISA_REVISAO,
            );
        });
    });
});