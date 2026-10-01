"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";

import { ModuloAnalitico } from "@/features/analytics/components/modulo-analitico";

type AnaliticoLandingProps = {
  municipioInicial?: string;
};

/**
 * Envolve o módulo analítico na Landing Page e mantém a URL estável por
 * município (ex.: /?municipio=057), útil para SEO e compartilhamento,
 * sem exigir login (ERS Seção 3). O valor é o `codigo_municipio` interno
 * usado pela API real, não o código IBGE.
 */
export function AnaliticoLanding({ municipioInicial }: AnaliticoLandingProps) {
  const router = useRouter();

  const aoMudarMunicipio = useCallback(
    (codigoMunicipio: string) => {
      const url =
        codigoMunicipio && codigoMunicipio !== "todos"
          ? `/?municipio=${codigoMunicipio}#modulo-analitico`
          : "/#modulo-analitico";

      router.replace(url, { scroll: false });
    },
    [router],
  );

  return (
    <ModuloAnalitico
      permitirExportacao={false}
      municipioInicial={municipioInicial}
      onMunicipioChange={aoMudarMunicipio}
    />
  );
}
