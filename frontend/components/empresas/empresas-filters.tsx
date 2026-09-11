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

import { useMunicipios } from "@/features/municipalities/hooks/use-municipios";

type EmpresasFiltersProps = {
  busca: string;
  municipio: string;
  setor: string;
  porte: string;
  natureza: string;

  onBuscaChange: (value: string) => void;
  onMunicipioChange: (value: string) => void;
  onSetorChange: (value: string) => void;
  onPorteChange: (value: string) => void;
  onNaturezaChange: (value: string) => void;
  onLimpar: () => void;
};

export function EmpresasFilters({
  busca,
  municipio,
  setor,
  porte,
  natureza,
  onBuscaChange,
  onMunicipioChange,
  onSetorChange,
  onPorteChange,
  onNaturezaChange,
  onLimpar,
}: EmpresasFiltersProps) {
  const { municipios, carregando } = useMunicipios();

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
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1.5fr_auto]">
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

        {/* Natureza da Despesa */}
        <Select
          value={natureza}
          onValueChange={(value) => onNaturezaChange(value ?? "todas")}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Natureza da despesa" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todas">Todas as naturezas</SelectItem>

            <SelectItem value="Outros Serviços de Terceiros - Pessoa Jurídica">
              Outros Serviços de Terceiros - PJ
            </SelectItem>

            <SelectItem value="Material de Consumo">
              Material de Consumo
            </SelectItem>

            <SelectItem value="Obras e Instalações">
              Obras e Instalações
            </SelectItem>

            <SelectItem value="Equipamentos e Material Permanente">
              Equipamentos e Material Permanente
            </SelectItem>

            <SelectItem value="Material, Bem ou Serviço para Distribuição Gratuita">
              Material, Bem ou Serviço para Distribuição Gratuita
            </SelectItem>

            <SelectItem value="Serviços de TIC - Pessoa Jurídica">
              Serviços de TIC - PJ
            </SelectItem>

            <SelectItem value="Serviços de Consultoria">
              Serviços de Consultoria
            </SelectItem>
          </SelectContent>
        </Select>

        {/* Limpar */}
        <Button variant="outline" onClick={onLimpar}>
          <X className="size-4" />
          Limpar filtros
        </Button>
      </div>
    </div>
  );
}
