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

type EditaisFiltersProps = {
  busca: string;
  municipio: string;
  categoria: string;
  status: string;

  onBuscaChange: (value: string) => void;
  onMunicipioChange: (value: string) => void;
  onCategoriaChange: (value: string) => void;
  onStatusChange: (value: string) => void;

  onLimpar: () => void;
};

export function EditaisFilters({
  busca,
  municipio,
  categoria,
  status,
  onBuscaChange,
  onMunicipioChange,
  onCategoriaChange,
  onStatusChange,
  onLimpar,
}: EditaisFiltersProps) {
  const { municipios, carregando } = useMunicipios();

  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-card p-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

        <Input
          value={busca}
          onChange={(event) => onBuscaChange(event.target.value)}
          placeholder="Buscar por edital ou órgão..."
          className="pl-9"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1fr_1.4fr_1fr_auto]">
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

        <div className="space-y-2">
          <span className="text-xs font-medium text-muted-foreground">
            Categoria / Natureza da despesa
          </span>

          <Select
            value={categoria}
            onValueChange={(value) => onCategoriaChange(value ?? "todas")}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Todas as categorias" />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="todas">Todas as categorias</SelectItem>

              <SelectItem value="Material de Consumo">
                Material de Consumo
              </SelectItem>

              <SelectItem value="Obras e Instalações">
                Obras e Instalações
              </SelectItem>

              <SelectItem value="Equipamentos e Material Permanente">
                Equipamentos e Material Permanente
              </SelectItem>

              <SelectItem value="Serviços de TIC - Pessoa Jurídica">
                Serviços de TIC - Pessoa Jurídica
              </SelectItem>

              <SelectItem value="Serviços de Consultoria">
                Serviços de Consultoria
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-medium text-muted-foreground">
            Status
          </span>

          <Select
            value={status}
            onValueChange={(value) => onStatusChange(value ?? "todos")}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Todos os status" />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value="todos">Todos os status</SelectItem>

              <SelectItem value="Aberto">Aberto</SelectItem>

              <SelectItem value="Em andamento">Em andamento</SelectItem>

              <SelectItem value="Encerrado">Encerrado</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-end">
          <Button variant="outline" className="w-full" onClick={onLimpar}>
            <X className="size-4" />
            Limpar filtros
          </Button>
        </div>
      </div>
    </div>
  );
}
