export type CpfExtraido = {
    valorOriginal: string;
    valorNormalizado: string;
};

export class ExtratorCpf {
    extrair(texto: string): CpfExtraido[] {
        const candidatos =
            texto.match(
                /\d{3}[.\s]?\d{3}[.\s]?\d{3}[-\s]?\d{2}/g,
            ) ?? [];

        return candidatos.map((candidato) => ({
            valorOriginal: candidato,
            valorNormalizado: candidato.replace(/\D/g, ''),
        }));
    }
}