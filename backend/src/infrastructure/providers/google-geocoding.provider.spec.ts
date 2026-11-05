import { GoogleGeocodingProvider } from './google-geocoding.provider';
import type { HttpClient } from './http-client';

describe('GoogleGeocodingProvider', () => {
    it('deve converter um endereço em latitude e longitude', async () => {
        const httpClient: HttpClient = {
            get: jest.fn().mockResolvedValue({
                data: {
                    status: 'OK',
                    results: [
                        {
                            geometry: {
                                location: {
                                    lat: -3.494,
                                    lng: -39.578,
                                },
                            },
                        },
                    ],
                },
            }),
        };

        const provider = new GoogleGeocodingProvider(
            httpClient,
            'google-api-key',
        );

        const resultado = await provider.geocode({
            cep: '62500000',
            logradouro: 'Rua Principal',
            numero: '100',
            bairro: 'Centro',
            municipio: 'Itapipoca',
            uf: 'CE',
        });

        expect(resultado).toEqual({
            latitude: -3.494,
            longitude: -39.578,
        });

        expect(httpClient.get).toHaveBeenCalledTimes(1);

        const [url] = (httpClient.get as jest.Mock).mock.calls[0];

        expect(url).toContain(
            'https://maps.googleapis.com/maps/api/geocode/json',
        );
        expect(url).toContain('address=');
        expect(url).toContain('key=google-api-key');
    });

    it('deve rejeitar quando o Google não encontrar o endereço', async () => {
        const httpClient: HttpClient = {
            get: jest.fn().mockResolvedValue({
                data: {
                    status: 'ZERO_RESULTS',
                    results: [],
                },
            }),
        };

        const provider = new GoogleGeocodingProvider(
            httpClient,
            'google-api-key',
        );

        await expect(
            provider.geocode({
                cep: '62500000',
                municipio: 'Itapipoca',
                uf: 'CE',
            }),
        ).rejects.toThrow('A API externa retornou uma resposta inválida.');
    });

    it('deve rejeitar quando a resposta não possui coordenadas válidas', async () => {
        const httpClient: HttpClient = {
            get: jest.fn().mockResolvedValue({
                data: {
                    status: 'OK',
                    results: [
                        {
                            geometry: {
                                location: {},
                            },
                        },
                    ],
                },
            }),
        };

        const provider = new GoogleGeocodingProvider(
            httpClient,
            'google-api-key',
        );

        await expect(
            provider.geocode({
                municipio: 'Itapipoca',
                uf: 'CE',
            }),
        ).rejects.toThrow('A API externa retornou uma resposta inválida.');
    });
});