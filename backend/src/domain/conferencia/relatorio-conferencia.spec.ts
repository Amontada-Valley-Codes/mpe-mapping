import {
    gerarRelatorioConferencia,
    type ConferenciaRelatorioItem,
} from './relatorio-conferencia';
import { ResultadoConferencia } from '../enums/resultado-conferencia.enum';

describe('gerarRelatorioConferencia', () => {
    it('deve gerar resumo com a quantidade de cada resultado', () => {
        const conferencias: ConferenciaRelatorioItem[] = [
            {
                campo: 'CNPJ',
                fonteReferencia: 'OpenCNPJ',
                fonteDocumento: 'CARTAO_CNPJ',
                valorReferencia: '12345678000195',
                valorExtraido: '12345678000195',
                resultado: ResultadoConferencia.COMPATIVEL,
            },
            {
                campo: 'RAZAO_SOCIAL',
                fonteReferencia: 'OpenCNPJ',
                fonteDocumento: 'CARTAO_CNPJ',
                resultado: ResultadoConferencia.DIVERGENTE,
            },
            {
                campo: 'CPF',
                fonteReferencia: 'CONTRATO_SOCIAL',
                fonteDocumento: 'DOCUMENTO_SOCIO',
                resultado: ResultadoConferencia.NAO_ENCONTRADO,
            },
            {
                campo: 'ENDERECO',
                fonteReferencia: 'OpenCNPJ',
                fonteDocumento: 'COMPROVANTE',
                resultado: ResultadoConferencia.ILEGIVEL,
            },
            {
                campo: 'NOME',
                fonteReferencia: 'CONTRATO_SOCIAL',
                fonteDocumento: 'DOCUMENTO_SOCIO',
                resultado: ResultadoConferencia.PRECISA_REVISAO,
            },
            {
                campo: 'CEP',
                fonteReferencia: 'OpenCNPJ',
                fonteDocumento: 'COMPROVANTE',
                resultado: ResultadoConferencia.COMPATIVEL,
            },
        ];

        const relatorio = gerarRelatorioConferencia(
            'empresa-123',
            conferencias,
        );

        expect(relatorio.empresaId).toBe('empresa-123');

        expect(relatorio.resumo).toEqual({
            compativeis: 2,
            divergentes: 1,
            naoEncontrados: 1,
            ilegiveis: 1,
            precisamRevisao: 1,
        });
    });

    it('deve preservar os dados necessários para o ADMIN entender cada divergência', () => {
        const conferencia: ConferenciaRelatorioItem = {
            campo: 'RAZAO_SOCIAL',
            fonteReferencia: 'OpenCNPJ',
            fonteDocumento: 'CARTAO_CNPJ',
            valorReferencia: 'EMPRESA EXEMPLO LTDA',
            valorExtraido: 'EMPRESA EXEMPLO SA',
            resultado: ResultadoConferencia.PRECISA_REVISAO,
            confianca: 0.82,
            motivo: 'Os valores apresentam diferença e precisam de revisão.',
        };

        const relatorio = gerarRelatorioConferencia(
            'empresa-123',
            [conferencia],
        );

        expect(relatorio.campos).toEqual([conferencia]);
    });

    it('não deve incluir texto bruto do documento no relatório', () => {
        const conferencia: ConferenciaRelatorioItem = {
            campo: 'CNPJ',
            fonteReferencia: 'OpenCNPJ',
            fonteDocumento: 'CARTAO_CNPJ',
            valorReferencia: '12345678000195',
            valorExtraido: '12345678000195',
            resultado: ResultadoConferencia.COMPATIVEL,
        };

        const relatorio = gerarRelatorioConferencia(
            'empresa-123',
            [conferencia],
        );

        expect(relatorio).not.toHaveProperty('textoBruto');
        expect(relatorio.campos[0]).not.toHaveProperty('textoBruto');
    });

    it('deve gerar resumo zerado quando não houver conferências', () => {
        const relatorio = gerarRelatorioConferencia(
            'empresa-123',
            [],
        );

        expect(relatorio.resumo).toEqual({
            compativeis: 0,
            divergentes: 0,
            naoEncontrados: 0,
            ilegiveis: 0,
            precisamRevisao: 0,
        });

        expect(relatorio.campos).toEqual([]);
    });
});