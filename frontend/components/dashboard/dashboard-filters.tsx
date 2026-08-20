"use client";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function DashboardFilters() {
  return (
    <div className="grid gap-4 rounded-xl border bg-card p-4 lg:grid-cols-[1fr_1fr_1fr_1.6fr_auto_auto]">
      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">
          Município
        </span>

        <Select defaultValue="todos">
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Todos" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="fortaleza">Fortaleza</SelectItem>
            <SelectItem value="sobral">Sobral</SelectItem>
            <SelectItem value="juazeiro">Juazeiro do Norte</SelectItem>
            <SelectItem value="caucaia">Caucaia</SelectItem>
            <SelectItem value="maracanau">Maracanaú</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">
          Setor
        </span>

        <Select defaultValue="todos">
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Todos" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="comercio">Comércio</SelectItem>
            <SelectItem value="servicos">Serviços</SelectItem>
            <SelectItem value="industria">Indústria</SelectItem>
            <SelectItem value="alimentacao">Alimentação</SelectItem>
            <SelectItem value="construcao">Construção</SelectItem>
            <SelectItem value="tecnologia">Tecnologia</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">
          Porte
        </span>

        <Select defaultValue="todos">
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Todos" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="me">ME</SelectItem>
            <SelectItem value="epp">EPP</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">
          Natureza da Despesa
        </span>

        <Select defaultValue="todas">
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Todas" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value="todas">Todas</SelectItem>
            <SelectItem value="terceiros-pj">
              Outros Serviços de Terceiros - PJ
            </SelectItem>
            <SelectItem value="material-consumo">
              Material de Consumo
            </SelectItem>
            <SelectItem value="obras-instalacoes">
              Obras e Instalações
            </SelectItem>
            <SelectItem value="equipamentos">
              Equipamentos e Material Permanente
            </SelectItem>
            <SelectItem value="distribuicao-gratuita">
              Material, Bem ou Serviço para Distribuição Gratuita
            </SelectItem>
            <SelectItem value="tic-pj">
              Serviços de TIC - Pessoa Jurídica
            </SelectItem>
            <SelectItem value="consultoria">
              Serviços de Consultoria
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-end">
        <Button className="w-full">
          Aplicar filtros
        </Button>
      </div>

      <div className="flex items-end">
        <Button variant="outline" className="w-full">
          Limpar filtros
        </Button>
      </div>
    </div>
  );
}