import { ResultadoConferencia } from '../enums/resultado-conferencia.enum';

export type CampoConferencia =
    | 'CNPJ'
    | 'CPF'
    | 'CEP'
    | 'RAZAO_SOCIAL'
    | 'NOME'
    | 'LOGRADOURO'
    | 'NUMERO'
    | 'COMPLEMENTO'
    | 'BAIRRO'
    | 'MUNICIPIO'
    | 'UF';

export type ResultadoRegraConferencia = {
    resultado: ResultadoConferencia;
    motivo: string;
};

export function compararIdentificador(
    valorReferencia: string | undefined,
    valorExtraido: string | undefined,
): ResultadoRegraConferencia {
    if (!valorExtraido) {
        return {
            resultado: ResultadoConferencia.NAO_ENCONTRADO,
            motivo: 'Valor não encontrado na fonte do documento.',
        };
    }

    if (!valorReferencia) {
        return {
            resultado: ResultadoConferencia.NAO_ENCONTRADO,
            motivo: 'Valor de referência não encontrado.',
        };
    }

    if (valorReferencia === valorExtraido) {
        return {
            resultado: ResultadoConferencia.COMPATIVEL,
            motivo: 'Os valores são exatamente iguais.',
        };
    }

    return {
        resultado: ResultadoConferencia.DIVERGENTE,
        motivo: 'Os valores são diferentes.',
    };
}

export function compararNome(
    valorReferencia: string | undefined,
    valorExtraido: string | undefined,
): ResultadoRegraConferencia {
    if (!valorExtraido) {
        return {
            resultado: ResultadoConferencia.NAO_ENCONTRADO,
            motivo: 'Nome não encontrado na fonte do documento.',
        };
    }

    if (!valorReferencia) {
        return {
            resultado: ResultadoConferencia.NAO_ENCONTRADO,
            motivo: 'Nome de referência não encontrado.',
        };
    }

    if (valorReferencia === valorExtraido) {
        return {
            resultado: ResultadoConferencia.COMPATIVEL,
            motivo: 'Os nomes normalizados são iguais.',
        };
    }

    return {
        resultado: ResultadoConferencia.PRECISA_REVISAO,
        motivo: 'Os nomes apresentam diferença e precisam de revisão.',
    };
}

export function compararCampoNormalizado(
    valorReferencia: string | undefined,
    valorExtraido: string | undefined,
): ResultadoRegraConferencia {
    if (!valorExtraido) {
        return {
            resultado: ResultadoConferencia.NAO_ENCONTRADO,
            motivo: 'Valor não encontrado na fonte do documento.',
        };
    }

    if (!valorReferencia) {
        return {
            resultado: ResultadoConferencia.NAO_ENCONTRADO,
            motivo: 'Valor de referência não encontrado.',
        };
    }

    if (valorReferencia === valorExtraido) {
        return {
            resultado: ResultadoConferencia.COMPATIVEL,
            motivo: 'Os valores normalizados são iguais.',
        };
    }

    return {
        resultado: ResultadoConferencia.PRECISA_REVISAO,
        motivo: 'Os valores apresentam diferença e precisam de revisão.',
    };
}

export function compararCampo(
    campo: CampoConferencia,
    valorReferencia: string | undefined,
    valorExtraido: string | undefined,
): ResultadoRegraConferencia {
    switch (campo) {
        case 'CNPJ':
        case 'CPF':
        case 'CEP':
            return compararIdentificador(valorReferencia, valorExtraido);

        case 'NOME':
            return compararNome(valorReferencia, valorExtraido);

        case 'RAZAO_SOCIAL':
        case 'LOGRADOURO':
        case 'NUMERO':
        case 'COMPLEMENTO':
        case 'BAIRRO':
        case 'MUNICIPIO':
        case 'UF':
            return compararCampoNormalizado(valorReferencia, valorExtraido);
    }
}