"use client";

import { useEffect, useState } from "react";

import { listarMunicipios } from "@/features/municipalities/services/municipios.service";

import type { Municipio } from "@/features/municipalities/types/municipio";

export function useMunicipios() {
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    async function carregarMunicipios() {
      try {
        setCarregando(true);
        setErro(null);

        const dados = await listarMunicipios();

        setMunicipios(dados);
      } catch (error) {
        console.error("Erro ao carregar municípios:", error);

        setErro("Não foi possível carregar os municípios.");
      } finally {
        setCarregando(false);
      }
    }

    carregarMunicipios();
  }, []);

  return {
    municipios,
    carregando,
    erro,
  };
}
