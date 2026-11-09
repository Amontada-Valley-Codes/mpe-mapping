import { normalizarTexto } from "./normalizar-texto";

export type RazaoSocialExtraida = {
    valorOriginal: string;
    valorNormalizado: string;
};

export class ExtratorRazaoSocial {
    extrair(valor: string): RazaoSocialExtraida {
        return {
            valorOriginal: valor,
            valorNormalizado: normalizarTexto(valor),
        };
    }
}