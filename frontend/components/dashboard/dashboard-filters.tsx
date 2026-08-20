"use client";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type DashboardFiltersProps = {
  municipio: string;
  ano: string;

  onMunicipioChange: (value: string) => void;
  onAnoChange: (value: string) => void;

  onAplicar: () => void;
  onLimpar: () => void;
};

export function DashboardFilters({
  municipio,
  ano,
  onMunicipioChange,
  onAnoChange,
  onAplicar,
  onLimpar,
}: DashboardFiltersProps) {
  return (
    <div className="grid gap-4 rounded-xl border bg-card p-4 lg:grid-cols-[1fr_1fr_auto_auto]">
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

            <SelectItem value="Fortaleza">Fortaleza</SelectItem>

            <SelectItem value="Sobral">Sobral</SelectItem>

            <SelectItem value="Juazeiro do Norte">Juazeiro do Norte</SelectItem>

            <SelectItem value="Caucaia">Caucaia</SelectItem>

            <SelectItem value="Maracanaú">Maracanaú</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">Ano</span>

        <Select
          value={ano}
          onValueChange={(value) => onAnoChange(value ?? "todos")}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Todos os anos" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos os anos</SelectItem>

            <SelectItem value="2022">2022</SelectItem>
            <SelectItem value="2023">2023</SelectItem>
            <SelectItem value="2024">2024</SelectItem>
            <SelectItem value="2025">2025</SelectItem>
            <SelectItem value="2026">2026</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-end">
        <Button className="w-full" onClick={onAplicar}>
          Aplicar filtros
        </Button>
      </div>

      <div className="flex items-end">
        <Button variant="outline" className="w-full" onClick={onLimpar}>
          Limpar filtros
        </Button>
      </div>
    </div>
  );
}
