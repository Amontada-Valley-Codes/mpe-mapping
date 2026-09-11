export type Municipio = {
  codigo_municipio: string;
  nome_municipio: string;
  codigo_municipio_ibge: string | null;
  codigo_municipio_geonames: string | null;
};

export type MunicipiosResponse = {
  name: string;
  elements: Municipio[];
  links?: {
    rel: string;
    title: string;
    href: string;
  }[];
};