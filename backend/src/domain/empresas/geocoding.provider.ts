export type GeocodingInput = {
    cep?: string;
    logradouro?: string;
    numero?: string;
    bairro?: string;
    municipio?: string;
    uf?: string;
};

export type GeocodingResult = {
    latitude: number;
    longitude: number;
};

export interface GeocodingProvider {
    geocode(input: GeocodingInput): Promise<GeocodingResult>;
}