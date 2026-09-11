import type { Municipio, MunicipiosResponse } from "@/features/municipalities/types/municipio";

const API_URL = "https://mpe-mapping.onrender.com";

export async function listarMunicipios(): Promise<Municipio[]> {
  const response = await fetch(`${API_URL}/municipios`);

  if (!response.ok) {
    throw new Error(`Erro ao buscar municípios: ${response.status}`);
  }

  const dados: MunicipiosResponse = await response.json();

  return dados.elements
    .filter((municipio) => municipio.codigo_municipio_ibge !== null)
    .sort((a, b) =>
      a.nome_municipio.localeCompare(b.nome_municipio, "pt-BR"),
    );
}