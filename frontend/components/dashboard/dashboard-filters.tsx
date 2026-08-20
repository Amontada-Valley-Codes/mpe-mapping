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
  setor: string;
  porte: string;
  natureza: string;

  onMunicipioChange: (value: string) => void;
  onSetorChange: (value: string) => void;
  onPorteChange: (value: string) => void;
  onNaturezaChange: (value: string) => void;

  onAplicar: () => void;
  onLimpar: () => void;
};

export function DashboardFilters({
  municipio,
  setor,
  porte,
  natureza,
  onMunicipioChange,
  onSetorChange,
  onPorteChange,
  onNaturezaChange,
  onAplicar,
  onLimpar,
}: DashboardFiltersProps) {
  return (
    <div className="grid gap-4 rounded-xl border bg-card p-4 lg:grid-cols-[1fr_1fr_1fr_1.6fr_auto_auto]">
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
            <SelectValue placeholder="Todos" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="Fortaleza">Fortaleza</SelectItem>
            <SelectItem value="Sobral">Sobral</SelectItem>
            <SelectItem value="Juazeiro do Norte">Juazeiro do Norte</SelectItem>
            <SelectItem value="Caucaia">Caucaia</SelectItem>
            <SelectItem value="Maracanaú">Maracanaú</SelectItem>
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
            <SelectValue placeholder="Todos" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="Comércio">Comércio</SelectItem>
            <SelectItem value="Serviços">Serviços</SelectItem>
            <SelectItem value="Indústria">Indústria</SelectItem>
            <SelectItem value="Alimentação">Alimentação</SelectItem>
            <SelectItem value="Construção">Construção</SelectItem>
            <SelectItem value="Tecnologia">Tecnologia</SelectItem>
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
            <SelectValue placeholder="Todos" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="ME">ME</SelectItem>
            <SelectItem value="EPP">EPP</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Natureza da Despesa */}
      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">
          Natureza da Despesa
        </span>

        <Select
          value={natureza}
          onValueChange={(value) => onNaturezaChange(value ?? "todas")}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Todas" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todas">Todas</SelectItem>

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

            <SelectItem value="Serviços de Tecnologia da Informação e Comunicação - Pessoa Jurídica">
              Serviços de TIC - Pessoa Jurídica
            </SelectItem>

            <SelectItem value="Serviços de Consultoria">
              Serviços de Consultoria
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Aplicar */}
      <div className="flex items-end">
        <Button className="w-full" onClick={onAplicar}>
          Aplicar filtros
        </Button>
      </div>

      {/* Limpar */}
      <div className="flex items-end">
        <Button variant="outline" className="w-full" onClick={onLimpar}>
          Limpar filtros
        </Button>
      </div>
    </div>
  );
}
