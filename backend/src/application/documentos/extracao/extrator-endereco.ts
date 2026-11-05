import { normalizarTexto } from './normalizar-texto';

export type EnderecoExtraido = {
    logradouro?: string;
    numero?: string;
    complemento?: string;
    bairro?: string;
    municipio?: string;
    uf?: string;
    cep?: string;
};

export type EnderecoNormalizado = {
    logradouro?: string;
    numero?: string;
    complemento?: string;
    bairro?: string;
    municipio?: string;
    uf?: string;
    cep?: string;
};

export type ResultadoEnderecoExtraido = {
    valorOriginal: EnderecoExtraido;
    valorNormalizado: EnderecoNormalizado;
};

export class ExtratorEndereco {
    extrair(endereco: EnderecoExtraido): ResultadoEnderecoExtraido {
        return {
            valorOriginal: endereco,
            valorNormalizado: {
                logradouro: endereco.logradouro
                    ? normalizarTexto(endereco.logradouro)
                    : undefined,
                numero: endereco.numero?.trim(),
                complemento: endereco.complemento
                    ? normalizarTexto(endereco.complemento)
                    : undefined,
                bairro: endereco.bairro
                    ? normalizarTexto(endereco.bairro)
                    : undefined,
                municipio: endereco.municipio
                    ? normalizarTexto(endereco.municipio)
                    : undefined,
                uf: endereco.uf
                    ? normalizarTexto(endereco.uf)
                    : undefined,
                cep: endereco.cep
                    ? endereco.cep.replace(/\D/g, '')
                    : undefined,
            },
        };
    }
}