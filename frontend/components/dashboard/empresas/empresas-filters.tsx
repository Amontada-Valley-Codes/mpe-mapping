"use client";

import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type EmpresasFiltersProps = {
  busca: string;
  municipio: string;
  setor: string;
  porte: string;

  onBuscaChange: (value: string) => void;
  onMunicipioChange: (value: string) => void;
  onSetorChange: (value: string) => void;
  onPorteChange: (value: string) => void;
  onLimpar: () => void;
};

export function EmpresasFilters({
  busca,
  municipio,
  setor,
  porte,
  onBuscaChange,
  onMunicipioChange,
  onSetorChange,
  onPorteChange,
  onLimpar,
}: EmpresasFiltersProps) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-card p-4">
      {/* Busca */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

        <Input
          value={busca}
          onChange={(event) => onBuscaChange(event.target.value)}
          placeholder="Buscar por empresa ou CNPJ..."
          className="pl-9"
        />
      </div>

      {/* Filtros */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]">
        {/* Município */}
        <Select
          value={municipio}
          onValueChange={(value) => onMunicipioChange(value ?? "todos")}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Município" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos os municípios</SelectItem>

            <SelectItem value="Fortaleza">Fortaleza</SelectItem>

            <SelectItem value="Sobral">Sobral</SelectItem>

            <SelectItem value="Juazeiro do Norte">Juazeiro do Norte</SelectItem>

            <SelectItem value="Caucaia">Caucaia</SelectItem>

            <SelectItem value="Maracanaú">Maracanaú</SelectItem>
          </SelectContent>
        </Select>

        {/* Setor */}
        <Select
          value={setor}
          onValueChange={(value) => onSetorChange(value ?? "todos")}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Setor" />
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

        {/* Porte */}
        <Select
          value={porte}
          onValueChange={(value) => onPorteChange(value ?? "todos")}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Porte" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos os portes</SelectItem>

            <SelectItem value="ME">ME</SelectItem>

            <SelectItem value="EPP">EPP</SelectItem>
          </SelectContent>
        </Select>

        {/* Limpar filtros */}
        <Button variant="outline" onClick={onLimpar}>
          <X className="size-4" />
          Limpar filtros
        </Button>
      </div>
    </div>
  );
}
