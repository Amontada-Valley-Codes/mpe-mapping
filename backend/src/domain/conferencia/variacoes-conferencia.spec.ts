import { compararCampo, compararIdentificador } from './regras-conferencia';
import { normalizarTexto } from '../../application/documentos/extracao/normalizar-texto';
import { ResultadoConferencia } from '../enums/resultado-conferencia.enum';

describe('variações de conferência', () => {
    describe('normalização de texto', () => {
        it('deve tratar variações de acentuação como equivalentes', () => {
            expect(normalizarTexto('Comércio São José')).toBe(
                normalizarTexto('COMERCIO SAO JOSE'),
            );
        });

        it('deve preservar abreviações diferentes para revisão', () => {
            const resultado = compararCampo(
                'LOGRADOURO',
                normalizarTexto('Avenida Santos Dumont'),
                normalizarTexto('Av. Santos Dumont'),
            );

            expect(resultado.resultado).toBe(
                ResultadoConferencia.PRECISA_REVISAO,
            );
        });

        it('deve tratar pontuação diferente como equivalente após normalização', () => {
            const resultado = compararCampo(
                'RAZAO_SOCIAL',
                normalizarTexto('José & Filhos Ltda.'),
                normalizarTexto('Jose Filhos Ltda'),
            );

            expect(resultado.resultado).toBe(
                ResultadoConferencia.COMPATIVEL,
            );
        });
    });

    describe('erros de OCR', () => {
        it('deve enviar diferença de nome causada por OCR para revisão', () => {
            const resultado = compararCampo(
                'NOME',
                normalizarTexto('JOAO DA SILVA'),
                normalizarTexto('JOAO DA S1LVA'),
            );

            expect(resultado.resultado).toBe(
                ResultadoConferencia.PRECISA_REVISAO,
            );
        });

        it('não deve aplicar comparação aproximada em CNPJ com erro de OCR', () => {
            const resultado = compararIdentificador(
                '12345678000195',
                '12345678000196',
            );

            expect(resultado.resultado).toBe(
                ResultadoConferencia.DIVERGENTE,
            );
        });

        it('não deve aplicar comparação aproximada em CPF com erro de OCR', () => {
            const resultado = compararIdentificador(
                '12345678901',
                '12345678902',
            );

            expect(resultado.resultado).toBe(
                ResultadoConferencia.DIVERGENTE,
            );
        });
    });
});