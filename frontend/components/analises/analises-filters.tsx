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

type AnalisesFiltersProps = {
  municipio: string;
  setor: string;
  porte: string;

  onMunicipioChange: (value: string) => void;
  onSetorChange: (value: string) => void;
  onPorteChange: (value: string) => void;

  onLimpar: () => void;
};

export function AnalisesFilters({
  municipio,
  setor,
  porte,
  onMunicipioChange,
  onSetorChange,
  onPorteChange,
  onLimpar,
}: AnalisesFiltersProps) {
  return (
    <div className="grid gap-4 rounded-xl border bg-card p-4 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]">
      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">
          Município
        </span>

        <Select
          value={municipio}
          onValueChange={(value) =>
            onMunicipioChange(value ?? "todos")
          }
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Todos os municípios" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos os municípios</SelectItem>
            <SelectItem value="Fortaleza">Fortaleza</SelectItem>
            <SelectItem value="Sobral">Sobral</SelectItem>
            <SelectItem value="Juazeiro do Norte">
              Juazeiro do Norte
            </SelectItem>
            <SelectItem value="Caucaia">Caucaia</SelectItem>
            <SelectItem value="Maracanaú">Maracanaú</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">
          Setor
        </span>

        <Select
          value={setor}
          onValueChange={(value) =>
            onSetorChange(value ?? "todos")
          }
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

      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">
          Porte
        </span>

        <Select
          value={porte}
          onValueChange={(value) =>
            onPorteChange(value ?? "todos")
          }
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

      <div className="flex items-end">
        <Button
          variant="outline"
          className="w-full"
          onClick={onLimpar}
        >
          <X className="size-4" />
          Limpar filtros
        </Button>
      </div>
    </div>
  );
}