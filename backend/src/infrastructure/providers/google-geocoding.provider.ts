import {
    GeocodingInput,
    GeocodingProvider,
    GeocodingResult,
} from '../../domain/empresas/geocoding.provider';
import {
    HttpClient,
    HttpClientInvalidResponseError,
} from './http-client';

type GoogleGeocodingResponse = {
    status: string;
    results: Array<{
        geometry?: {
            location?: {
                lat?: number;
                lng?: number;
            };
        };
    }>;
};

export class GoogleGeocodingProvider implements GeocodingProvider {
    constructor(
        private readonly httpClient: HttpClient,
        private readonly apiKey: string,
        private readonly baseUrl = 'https://maps.googleapis.com/maps/api/geocode/json',
    ) { }

    async geocode(input: GeocodingInput): Promise<GeocodingResult> {
        const endereco = [
            input.logradouro,
            input.numero,
            input.bairro,
            input.municipio,
            input.uf,
            input.cep,
            'Brasil',
        ]
            .filter(Boolean)
            .join(', ');

        const url = new URL(this.baseUrl);

        url.searchParams.set('address', endereco);
        url.searchParams.set('key', this.apiKey);

        const response =
            await this.httpClient.get<GoogleGeocodingResponse>(url.toString());

        if (
            response.data.status !== 'OK' ||
            response.data.results.length === 0
        ) {
            throw new HttpClientInvalidResponseError();
        }

        const location = response.data.results[0]?.geometry?.location;

        if (
            typeof location?.lat !== 'number' ||
            typeof location.lng !== 'number'
        ) {
            throw new HttpClientInvalidResponseError();
        }

        return {
            latitude: location.lat,
            longitude: location.lng,
        };
    }
}