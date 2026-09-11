"use client";

import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useMunicipios } from "@/features/municipalities/hooks/use-municipios";

type MapaFiltersProps = {
  municipio: string;
  setor: string;
  porte: string;

  onMunicipioChange: (value: string) => void;
  onSetorChange: (value: string) => void;
  onPorteChange: (value: string) => void;

  onLimpar: () => void;
};

export function MapaFilters({
  municipio,
  setor,
  porte,
  onMunicipioChange,
  onSetorChange,
  onPorteChange,
  onLimpar,
}: MapaFiltersProps) {
  const { municipios, carregando } = useMunicipios();

  return (
    <div className="grid gap-4 rounded-xl border bg-card p-4 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]">
      {/* Município */}
      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">
          Município
        </span>

        <Select
          value={municipio}
          onValueChange={(value) => onMunicipioChange(value ?? "todos")}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Todos os municípios" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos os municípios</SelectItem>

            {carregando && (
              <SelectItem value="carregando" disabled>
                Carregando municípios...
              </SelectItem>
            )}

            {!carregando &&
              municipios.map((municipioItem) => (
                <SelectItem
                  key={municipioItem.codigo_municipio}
                  value={municipioItem.nome_municipio}
                >
                  {municipioItem.nome_municipio}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </div>

      {/* Setor */}
      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">Setor</span>

        <Select
          value={setor}
          onValueChange={(value) => onSetorChange(value ?? "todos")}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Todos os setores" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos os setores</SelectItem>
            <SelectItem value="Comércio">Comércio</SelectItem>
            <SelectItem value="Serviços">Serviços</SelectItem>
            <SelectItem value="Tecnologia">Tecnologia</SelectItem>
            <SelectItem value="Alimentação">Alimentação</SelectItem>
            <SelectItem value="Construção">Construção</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Porte */}
      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">Porte</span>

        <Select
          value={porte}
          onValueChange={(value) => onPorteChange(value ?? "todos")}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Todos os portes" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos os portes</SelectItem>
            <SelectItem value="ME">ME</SelectItem>
            <SelectItem value="EPP">EPP</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Limpar filtros */}
      <div className="flex items-end">
        <Button variant="outline" className="w-full" onClick={onLimpar}>
          <X className="size-4" />
          Limpar filtros
        </Button>
      </div>
    </div>
  );
}
