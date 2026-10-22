// Recursos sem rota publicada falham explicitamente e nunca fazem fallback para mocks.
export function unavailable(feature: string): never {
  throw new Error(`${feature} ainda não está disponível no serviço Atlas.`);
}