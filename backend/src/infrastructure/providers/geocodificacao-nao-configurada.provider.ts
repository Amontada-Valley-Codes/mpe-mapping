import type {
  GeocodingProvider,
  GeocodingResult,
} from '../../domain/empresas/geocoding.provider';

export class GeocodificacaoNaoConfiguradaError extends Error {
  constructor() {
    super('A geocodificação não está configurada.');
    this.name = 'GeocodificacaoNaoConfiguradaError';
  }
}

/**
 * Usado sem GOOGLE_MAPS_API_KEY: a aplicação sobe e as aprovações continuam
 * valendo; a localização fica pendente até a chave existir.
 */
export class GeocodificacaoNaoConfiguradaProvider implements GeocodingProvider {
  geocode(): Promise<GeocodingResult> {
    return Promise.reject(new GeocodificacaoNaoConfiguradaError());
  }
}
