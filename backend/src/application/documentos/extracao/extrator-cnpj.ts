import { isValidCnpj } from '../../../domain/empresas/cnpj';

export type CnpjExtraido = {
    valorOriginal: string;
    valorNormalizado: string;
};

export class ExtratorCnpj {
    extrair(texto: string): CnpjExtraido[] {
        const candidatos =
            texto.match(
                /\d{2}[.\s]?\d{3}[.\s]?\d{3}[\/\s]?\d{4}[-\s]?\d{2}/g,
            ) ?? [];

        return candidatos
            .map((candidato) => {
                const valorNormalizado = candidato.replace(/\D/g, '');

                if (!isValidCnpj(valorNormalizado)) {
                    return null;
                }

                return {
                    valorOriginal: candidato,
                    valorNormalizado,
                };
            })
            .filter(
                (resultado): resultado is CnpjExtraido => resultado !== null,
            );
    }
}