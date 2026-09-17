import { apiFetch } from "@/lib/api/client";
import type {
  Municipio,
  MunicipiosResponse,
} from "@/features/municipalities/types/municipio";

export async function listarMunicipios(): Promise<Municipio[]> {
  const dados = await apiFetch<MunicipiosResponse>(
    "/mpe-mapping/municipios",
  );

  return dados.elements
    .filter(
      (municipio) =>
        municipio.codigo_municipio_ibge !== null,
    )
    .sort((a, b) =>
      a.nome_municipio.localeCompare(
        b.nome_municipio,
        "pt-BR",
      ),
    );
}