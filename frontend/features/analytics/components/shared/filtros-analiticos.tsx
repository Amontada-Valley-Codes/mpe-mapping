"use client";

import { Loader2, RotateCcw, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMunicipios } from "@/features/municipalities/hooks/use-municipios";

const ANOS_DISPONIVEIS = ["2026", "2025", "2024", "2023"];

export type FiltrosAnaliticosValor = {
  municipio: string;
  ano: string;
};

type FiltrosAnaliticosProps = {
  valor: FiltrosAnaliticosValor;
  onChange: (valor: FiltrosAnaliticosValor) => void;
  onAplicar: () => void;
  onLimpar: () => void;
  carregando?: boolean;
};

/**
 * Filtros do módulo analítico.
 *
 * Apenas município e ano, porque são os únicos parâmetros que
 * `GET /mpe-mapping/analise` de fato aceita (`municipio_codigo`,
 * `ano_inicio`, `ano_fim`). Um filtro de "origem do fornecedor" existiu
 * aqui antes, mas não correspondia a nenhum parâmetro real da API — foi
 * removido para não fingir uma filtragem que não acontecia.
 */
export function FiltrosAnaliticos({
  valor,
  onChange,
  onAplicar,
  onLimpar,
  carregando = false,
}: FiltrosAnaliticosProps) {
  const { municipios, carregando: carregandoMunicipios, erro: erroMunicipios } =
    useMunicipios();

  return (
    <form
      className="flex flex-col gap-4 rounded-xl border bg-card p-4 md:flex-row md:flex-wrap md:items-end"
      onSubmit={(evento) => {
        evento.preventDefault();
        onAplicar();
      }}
      aria-label="Filtros da análise"
    >
      <div className="flex min-w-45 flex-1 flex-col gap-1.5">
        <Label htmlFor="filtro-municipio">Município</Label>

        <Select
          value={valor.municipio}
          onValueChange={(municipio) => onChange({ ...valor, municipio: municipio ?? "todos" })}
        >
          <SelectTrigger id="filtro-municipio" className="w-full">
            <SelectValue placeholder="Todos os municípios" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos os municípios</SelectItem>

            {municipios.map((municipio) => (
              <SelectItem key={municipio.codigo_municipio} value={municipio.codigo_municipio}>
                {municipio.nome_municipio}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {erroMunicipios ? (
          <p className="text-xs text-destructive">{erroMunicipios}</p>
        ) : carregandoMunicipios ? (
          <p className="text-xs text-muted-foreground">Carregando municípios...</p>
        ) : null}
      </div>

      <div className="flex min-w-32 flex-1 flex-col gap-1.5">
        <Label htmlFor="filtro-ano">Ano</Label>

        <Select value={valor.ano} onValueChange={(ano) => onChange({ ...valor, ano: ano ?? "todos" })}>
          <SelectTrigger id="filtro-ano" className="w-full">
            <SelectValue placeholder="Todos os anos" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos os anos</SelectItem>

            {ANOS_DISPONIVEIS.map((ano) => (
              <SelectItem key={ano} value={ano}>
                {ano}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex gap-2">
        <Button type="submit" disabled={carregando} className="gap-2">
          {carregando ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Search className="size-4" />
          )}
          Aplicar
        </Button>

        <Button type="button" variant="outline" onClick={onLimpar} className="gap-2">
          <RotateCcw className="size-4" />
          Limpar
        </Button>
      </div>
    </form>
  );
}
