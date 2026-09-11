"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { Building2, MapPin } from "lucide-react";

import { MapaFilters } from "@/features/map/components/mapa-filters";
import { empresasMock } from "@/features/companies/mocks/empresas.mock";

const MapaEmpresas = dynamic(
  () =>
    import("@/features/map/components/mapa-empresas").then((mod) => mod.MapaEmpresas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-162.5 items-center justify-center rounded-xl border bg-card">
        <span className="text-sm text-muted-foreground">
          Carregando mapa...
        </span>
      </div>
    ),
  },
);

export function MapaContent() {
  const [municipio, setMunicipio] = useState("todos");
  const [setor, setSetor] = useState("todos");
  const [porte, setPorte] = useState("todos");

  const empresasFiltradas = useMemo(() => {
    return empresasMock.filter((empresa) => {
      const correspondeMunicipio =
        municipio === "todos" || empresa.municipio === municipio;

      const correspondeSetor = setor === "todos" || empresa.setor === setor;

      const correspondePorte = porte === "todos" || empresa.porte === porte;

      return correspondeMunicipio && correspondeSetor && correspondePorte;
    });
  }, [municipio, setor, porte]);

  const totalMunicipios = useMemo(() => {
    return new Set(empresasFiltradas.map((empresa) => empresa.municipio)).size;
  }, [empresasFiltradas]);

  function limparFiltros() {
    setMunicipio("todos");
    setSetor("todos");
    setPorte("todos");
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mapa de MPEs</h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Visualize a distribuição das Micro e Pequenas Empresas pelo Ceará.
        </p>
      </div>

      <MapaFilters
        municipio={municipio}
        setor={setor}
        porte={porte}
        onMunicipioChange={setMunicipio}
        onSetorChange={setSetor}
        onPorteChange={setPorte}
        onLimpar={limparFiltros}
      />

      <div className="flex flex-wrap gap-3">
        <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2">
          <Building2 className="size-4 text-primary" />

          <span className="text-sm">
            <strong>{empresasFiltradas.length}</strong>{" "}
            {empresasFiltradas.length === 1
              ? "empresa encontrada"
              : "empresas encontradas"}
          </span>
        </div>

        <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2">
          <MapPin className="size-4 text-primary" />

          <span className="text-sm">
            <strong>{totalMunicipios}</strong>{" "}
            {totalMunicipios === 1 ? "município" : "municípios"}
          </span>
        </div>
      </div>

      {empresasFiltradas.length > 0 ? (
        <MapaEmpresas empresas={empresasFiltradas} />
      ) : (
        <div className="flex h-162.5 flex-col items-center justify-center rounded-xl border bg-card">
          <Building2 className="mb-3 size-8 text-muted-foreground" />

          <p className="font-medium">Nenhuma empresa encontrada</p>

          <p className="mt-1 text-sm text-muted-foreground">
            Altere ou limpe os filtros para visualizar empresas no mapa.
          </p>
        </div>
      )}
    </div>
  );
}
