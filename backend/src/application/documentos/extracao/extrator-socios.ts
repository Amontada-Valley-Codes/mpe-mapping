import { normalizarTexto } from './normalizar-texto';

export type SocioExtraido = {
    valorOriginal: string;
    valorNormalizado: string;
};

export class ExtratorSocios {
    extrair(nomes: string[]): SocioExtraido[] {
        return nomes.map((nome) => ({
            valorOriginal: nome,
            valorNormalizado: normalizarTexto(nome),
        }));
    }
}