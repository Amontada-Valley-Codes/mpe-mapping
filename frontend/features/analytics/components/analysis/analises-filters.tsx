"use client";

import { Check, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useMunicipios } from "@/features/municipalities/hooks/use-municipios";

type AnalisesFiltersProps = {
  municipio: string;
  anoInicio: string;
  anoFim: string;

  onMunicipioChange: (value: string) => void;
  onAnoInicioChange: (value: string) => void;
  onAnoFimChange: (value: string) => void;

  onAplicar: () => void;
  onLimpar: () => void;
};

const anos = ["2022", "2023", "2024", "2025", "2026"];

export function AnalisesFilters({
  municipio,
  anoInicio,
  anoFim,
  onMunicipioChange,
  onAnoInicioChange,
  onAnoFimChange,
  onAplicar,
  onLimpar,
}: AnalisesFiltersProps) {
  const { municipios, carregando } = useMunicipios();

  const municipioSelecionado = municipios.find(
    (item) => item.codigo_municipio === municipio,
  );

  return (
    <div className="grid gap-4 rounded-xl border bg-card p-4 md:grid-cols-2 xl:grid-cols-[1fr_180px_180px_auto_auto]">
      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">
          Município
        </span>

        <Select
          value={municipio}
          onValueChange={(value) => {
            console.log("MUNICÍPIO SELECIONADO NO SELECT:", value);

            onMunicipioChange(value || "todos");
          }}
        >
          <SelectTrigger className="w-full">
            <SelectValue
              placeholder={
                carregando
                  ? "Carregando municípios..."
                  : "Todos os municípios"
              }
            >
              {municipio === "todos"
                ? "Todos os municípios"
                : municipioSelecionado?.nome_municipio ??
                  `Município ${municipio}`}
            </SelectValue>
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">
              Todos os municípios
            </SelectItem>

            {carregando && (
              <SelectItem value="carregando" disabled>
                Carregando municípios...
              </SelectItem>
            )}

            {!carregando &&
              municipios.map((municipioItem) => (
                <SelectItem
                  key={municipioItem.codigo_municipio}
                  value={municipioItem.codigo_municipio}
                >
                  {municipioItem.nome_municipio}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">
          Ano inicial
        </span>

        <Select
          value={anoInicio}
          onValueChange={(value) =>
            onAnoInicioChange(value || "todos")
          }
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Ano inicial" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">
              Todos
            </SelectItem>

            {anos.map((ano) => (
              <SelectItem key={ano} value={ano}>
                {ano}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">
          Ano final
        </span>

        <Select
          value={anoFim}
          onValueChange={(value) =>
            onAnoFimChange(value || "todos")
          }
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Ano final" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">
              Todos
            </SelectItem>

            {anos.map((ano) => (
              <SelectItem key={ano} value={ano}>
                {ano}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-end">
        <Button
          type="button"
          className="w-full"
          onClick={onAplicar}
        >
          <Check className="size-4" />
          Aplicar filtros
        </Button>
      </div>

      <div className="flex items-end">
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={onLimpar}
        >
          <X className="size-4" />
          Limpar
        </Button>
      </div>
    </div>
  );
}