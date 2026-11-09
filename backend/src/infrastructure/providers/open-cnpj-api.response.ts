/**
 * Formato bruto devolvido pela OpenCNPJ (https://api.opencnpj.org/{cnpj}).
 * Todos os campos são tratados como opcionais e de tipo desconhecido porque
 * a resposta externa só é confiável depois de validada pelo provider.
 * Somente os campos usados pelo Atlas estão listados.
 */
export interface OpenCnpjApiSocio {
  nome_socio?: unknown;
  qualificacao_socio?: unknown;
}

export interface OpenCnpjApiResponse {
  cnpj?: unknown;
  razao_social?: unknown;
  nome_fantasia?: unknown;
  situacao_cadastral?: unknown;
  cep?: unknown;
  logradouro?: unknown;
  numero?: unknown;
  bairro?: unknown;
  municipio?: unknown;
  uf?: unknown;
  QSA?: unknown;
}
