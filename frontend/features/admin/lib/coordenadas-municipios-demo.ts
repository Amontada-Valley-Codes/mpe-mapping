/**
 * Coordenadas aproximadas (latitude/longitude) dos municípios usados nos
 * dados de demonstração administrativa. Uso exclusivo do mapa interno do
 * admin — não é a fonte de verdade geográfica do produto (essa é o código
 * IBGE, usado no módulo analítico). Aqui a chave é "Nome/UF" apenas porque
 * é assim que os dados de demonstração da fila de curadoria já registram
 * o município de interesse.
 */
export const COORDENADAS_MUNICIPIOS_DEMO: Record<
  string,
  { lat: number; lng: number; codigoIbge: string }
> = {
  "Fortaleza/CE": { lat: -3.7327, lng: -38.527, codigoIbge: "2304400" },
  "Sobral/CE": { lat: -3.6862, lng: -40.3494, codigoIbge: "2312908" },
  "Juazeiro do Norte/CE": { lat: -7.2131, lng: -39.3153, codigoIbge: "2307304" },
  "Itapipoca/CE": { lat: -3.4941, lng: -39.5786, codigoIbge: "2306603" },
  "São Paulo/SP": { lat: -23.5505, lng: -46.6333, codigoIbge: "3550308" },
  "Rio de Janeiro/RJ": { lat: -22.9068, lng: -43.1729, codigoIbge: "3304557" },
  "Belo Horizonte/MG": { lat: -19.9167, lng: -43.9345, codigoIbge: "3106200" },
  "Recife/PE": { lat: -8.0476, lng: -34.877, codigoIbge: "2611606" },
  "Brasília/DF": { lat: -15.7939, lng: -47.8828, codigoIbge: "5300108" },
  "Salvador/BA": { lat: -12.9777, lng: -38.5016, codigoIbge: "2927408" },
};
