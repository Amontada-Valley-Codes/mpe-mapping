import type { LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

type MetricCardProps = {
  titulo: string;
  valor: string;
  descricao: string;
  indicador?: string;
  icon: LucideIcon;
};

export function MetricCard({
  titulo,
  valor,
  descricao,
  indicador,
  icon: Icon,
}: MetricCardProps) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">
              {titulo}
            </p>

            <p className="text-2xl font-bold tracking-tight">
              {valor}
            </p>
          </div>

          <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="size-5" />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 text-xs">
          {indicador && (
            <span className="font-medium text-emerald-600 dark:text-emerald-400">
              {indicador}
            </span>
          )}

          <span className="text-muted-foreground">
            {descricao}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}