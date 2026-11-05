import { ResultadoConferencia } from '../enums/resultado-conferencia.enum';

export type ConferenciaEntity = {
    id: string;

    empresaId: string;
    documentoId: string | null;

    campo: string;

    fonteReferencia: string;
    fonteDocumento: string;

    valorReferencia: string | null;
    valorExtraido: string | null;

    resultado: ResultadoConferencia;
    confianca: number | null;

    detalhes: unknown | null;

    criadoEm: Date;
};