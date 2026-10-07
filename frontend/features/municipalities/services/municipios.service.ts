import { apiFetch } from "@/lib/api/client";
import type {
  Municipio,
  MunicipiosResponse,
} from "@/features/municipalities/types/municipio";

function ordenarPorNome(municipios: Municipio[]): Municipio[] {
  return [...municipios].sort((a, b) =>
    a.nome_municipio.localeCompare(b.nome_municipio, "pt-BR"),
  );
}

/**
 * Lista os municípios disponíveis para filtro.
 *
 * Conectado à API real — sem dados de demonstração. O valor usado para
 * filtrar é sempre `codigo_municipio` (ex.: "057"), que é o que
 * `GET /mpe-mapping/analise` espera em `municipio_codigo`, não o código
 * IBGE nem o nome. Alguns registros da base (ex.: "T.C.M.") não têm
 * código IBGE e representam agregados/placeholders da fonte de dados; são
 * excluídos da lista de seleção.
 */
export async function listarMunicipios(): Promise<Municipio[]> {
  const dados = await apiFetch<MunicipiosResponse>("/mpe-mapping/municipios");

  return ordenarPorNome(
    dados.elements.filter((municipio) => municipio.codigo_municipio_ibge !== null),
  );
}
