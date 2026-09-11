"use client";

import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useMunicipios } from "@/features/municipalities/hooks/use-municipios";
import { cn } from "@/lib/utils";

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
  const { municipios, carregando } = useMunicipios();

  const [municipioAberto, setMunicipioAberto] = useState(false);

  const municipioSelecionado = municipios.find(
    (item) => item.codigo_municipio === municipio,
  );

  return (
    <div
      className="
        grid gap-4 rounded-xl border bg-card p-4
        md:grid-cols-2
        lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto]
        lg:items-end
      "
    >
      {/* Município */}
      <div className="min-w-0 space-y-2">
        <span className="block text-xs font-medium text-muted-foreground">
          Município
        </span>

        <Popover open={municipioAberto} onOpenChange={setMunicipioAberto}>
          <PopoverTrigger
            render={
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={municipioAberto}
                disabled={carregando}
                className="
                  h-10 w-full
                  justify-between
                  overflow-hidden
                  px-3
                  font-normal
                "
              />
            }
          >
            <span className="truncate">
              {carregando
                ? "Carregando municípios..."
                : municipio === "todos"
                  ? "Todos os municípios"
                  : (municipioSelecionado?.nome_municipio ??
                    "Selecione um município")}
            </span>

            <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
          </PopoverTrigger>

          <PopoverContent
            className="w-(--radix-popover-trigger-width) p-0"
            align="start"
          >
            <Command>
              <CommandInput placeholder="Pesquisar município..." />

              <CommandList>
                <CommandEmpty>Nenhum município encontrado.</CommandEmpty>

                <CommandItem
                  value="Todos os municípios"
                  onSelect={() => {
                    onMunicipioChange("todos");
                    setMunicipioAberto(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 size-4",
                      municipio === "todos" ? "opacity-100" : "opacity-0",
                    )}
                  />
                  Todos os municípios
                </CommandItem>

                {municipios.map((municipioItem) => (
                  <CommandItem
                    key={municipioItem.codigo_municipio}
                    value={municipioItem.nome_municipio}
                    onSelect={() => {
                      onMunicipioChange(municipioItem.codigo_municipio);

                      setMunicipioAberto(false);
                    }}
                  >
                    <Check
                      className={cn(
                        "mr-2 size-4",
                        municipio === municipioItem.codigo_municipio
                          ? "opacity-100"
                          : "opacity-0",
                      )}
                    />

                    {municipioItem.nome_municipio}
                  </CommandItem>
                ))}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>

      {/* Ano */}
      <div className="min-w-0 space-y-2">
        <span className="block text-xs font-medium text-muted-foreground">
          Ano
        </span>

        <Select
          value={ano}
          onValueChange={(value) => onAnoChange(value ?? "todos")}
        >
          <SelectTrigger className="h-10 w-full">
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

      {/* Aplicar */}
      <Button
        className="h-10 whitespace-nowrap"
        onClick={onAplicar}
        disabled={carregando}
      >
        Aplicar filtros
      </Button>

      {/* Limpar */}
      <Button
        variant="outline"
        className="h-10 whitespace-nowrap"
        onClick={onLimpar}
      >
        Limpar filtros
      </Button>
    </div>
  );
}
