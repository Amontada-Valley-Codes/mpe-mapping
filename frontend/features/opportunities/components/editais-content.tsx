"use client";

import { useMemo, useState } from "react";

import { EditaisFilters } from "@/features/opportunities/components/editais-filters";
import { EditaisList } from "@/features/opportunities/components/editais-list";

import { editaisMock } from "@/features/opportunities/mocks/editais.mock";

export function EditaisContent() {
  const [busca, setBusca] = useState("");
  const [municipio, setMunicipio] = useState("todos");
  const [categoria, setCategoria] = useState("todas");
  const [status, setStatus] = useState("todos");

  const editaisFiltrados = useMemo(() => {
    return editaisMock.filter((edital) => {
      const termo = busca.trim().toLowerCase();

      const correspondeBusca =
        termo === "" ||
        edital.titulo.toLowerCase().includes(termo) ||
        edital.orgao.toLowerCase().includes(termo) ||
        edital.descricao.toLowerCase().includes(termo) ||
        edital.objeto.toLowerCase().includes(termo);

      const correspondeMunicipio =
        municipio === "todos" || edital.municipio === municipio;

      const correspondeCategoria =
        categoria === "todas" || edital.categoria === categoria;

      const correspondeStatus = status === "todos" || edital.status === status;

      return (
        correspondeBusca &&
        correspondeMunicipio &&
        correspondeCategoria &&
        correspondeStatus
      );
    });
  }, [busca, municipio, categoria, status]);

  function limparFiltros() {
    setBusca("");
    setMunicipio("todos");
    setCategoria("todas");
    setStatus("todos");
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Editais e oportunidades
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Consulte oportunidades de compras públicas relacionadas às MPEs.
        </p>
      </div>

      <EditaisFilters
        busca={busca}
        municipio={municipio}
        categoria={categoria}
        status={status}
        onBuscaChange={setBusca}
        onMunicipioChange={setMunicipio}
        onCategoriaChange={setCategoria}
        onStatusChange={setStatus}
        onLimpar={limparFiltros}
      />

      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">
            {editaisFiltrados.length}
          </span>{" "}
          {editaisFiltrados.length === 1
            ? "edital encontrado"
            : "editais encontrados"}
        </p>
      </div>

      <EditaisList editais={editaisFiltrados} />
    </div>
  );
}
