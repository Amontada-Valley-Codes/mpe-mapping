import { ResultadoConferencia } from '../enums/resultado-conferencia.enum';

export type ConferenciaRelatorioItem = {
    campo: string;
    fonteReferencia: string;
    fonteDocumento: string;
    valorReferencia?: string;
    valorExtraido?: string;
    resultado: ResultadoConferencia;
    confianca?: number;
    motivo?: string;
};

export type RelatorioConferencia = {
    empresaId: string;
    resumo: {
        compativeis: number;
        divergentes: number;
        naoEncontrados: number;
        ilegiveis: number;
        precisamRevisao: number;
    };
    campos: ConferenciaRelatorioItem[];
};

export function gerarRelatorioConferencia(
    empresaId: string,
    conferencias: ConferenciaRelatorioItem[],
): RelatorioConferencia {
    return {
        empresaId,
        resumo: {
            compativeis: contarResultado(
                conferencias,
                ResultadoConferencia.COMPATIVEL,
            ),
            divergentes: contarResultado(
                conferencias,
                ResultadoConferencia.DIVERGENTE,
            ),
            naoEncontrados: contarResultado(
                conferencias,
                ResultadoConferencia.NAO_ENCONTRADO,
            ),
            ilegiveis: contarResultado(
                conferencias,
                ResultadoConferencia.ILEGIVEL,
            ),
            precisamRevisao: contarResultado(
                conferencias,
                ResultadoConferencia.PRECISA_REVISAO,
            ),
        },
        campos: conferencias,
    };
}

function contarResultado(
    conferencias: ConferenciaRelatorioItem[],
    resultado: ResultadoConferencia,
): number {
    return conferencias.filter((conferencia) => conferencia.resultado === resultado)
        .length;
}