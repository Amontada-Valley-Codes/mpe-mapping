"use client";

import {
  AlertTriangle,
  Building2,
  Download,
  Info,
  Landmark,
  Loader2,
  Percent,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MetricCard } from "@/components/shared/metric-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { GraficoPlotly } from "@/features/analytics/components/shared/grafico-plotly";
import {
  FiltrosAnaliticos,
  type FiltrosAnaliticosValor,
} from "@/features/analytics/components/shared/filtros-analiticos";
import {
  buscarGraficoColuna,
  buscarGraficoPizza,
  buscarIndicadores,
} from "@/features/analytics/services/analise.service";
import { baixarRelatorioAnalitico } from "@/features/reports/services/relatorios.service";
import type {
  FiguraPlotly,
  FiltroApuracao,
  IndicadoresPorte,
} from "@/features/analytics/types/indicadores";
import { formatarCentavos, formatarPercentual } from "@/lib/money";

const FILTROS_INICIAIS: FiltrosAnaliticosValor = {
  municipio: "todos",
  ano: "todos",
};

function paraFiltroApuracao(valor: FiltrosAnaliticosValor): FiltroApuracao {
  return {
    municipioCodigo: valor.municipio !== "todos" ? valor.municipio : undefined,
    anoInicio: valor.ano !== "todos" ? Number(valor.ano) : undefined,
    anoFim: valor.ano !== "todos" ? Number(valor.ano) : undefined,
  };
}

type ModuloAnaliticoProps = {
  /** Define se a exportação do relatório Excel ficará disponível. */
  permitirExportacao?: boolean;
  municipioInicial?: string;
  /** Notifica a página hospedeira quando o município muda, para manter a URL estável (SEO). */
  onMunicipioChange?: (codigoMunicipio: string) => void;
};

export function ModuloAnalitico({
  permitirExportacao = false,
  municipioInicial,
  onMunicipioChange,
}: ModuloAnaliticoProps) {
  const [filtros, setFiltros] = useState<FiltrosAnaliticosValor>({
    ...FILTROS_INICIAIS,
    municipio: municipioInicial ?? FILTROS_INICIAIS.municipio,
  });

  const [filtrosAplicados, setFiltrosAplicados] = useState(filtros);
  const [indicadores, setIndicadores] = useState<IndicadoresPorte | null>(null);
  const [graficoColuna, setGraficoColuna] = useState<FiguraPlotly | null>(null);
  const [graficoPizza, setGraficoPizza] = useState<FiguraPlotly | null>(null);
  const [erroGraficos, setErroGraficos] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [semDados, setSemDados] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [erroExportacao, setErroExportacao] = useState<string | null>(null);

  const carregar = useCallback(async (valor: FiltrosAnaliticosValor) => {
    setCarregando(true);
    setErro(null);
    setErroGraficos(null);
    setSemDados(false);

    const filtroApuracao = paraFiltroApuracao(valor);

    try {
      const resultado = await buscarIndicadores(filtroApuracao);

      if (!resultado) {
        setSemDados(true);
        setIndicadores(null);
        setGraficoColuna(null);
        setGraficoPizza(null);
      } else {
        setIndicadores(resultado);

        try {
          const [coluna, pizza] = await Promise.all([
            buscarGraficoColuna(filtroApuracao),
            buscarGraficoPizza(filtroApuracao),
          ]);

          setGraficoColuna(coluna);
          setGraficoPizza(pizza);
        } catch (erroGrafico) {
          console.error("Erro ao carregar gráficos:", erroGrafico);
          setErroGraficos("Não foi possível carregar os gráficos agora.");
          setGraficoColuna(null);
          setGraficoPizza(null);
        }
      }

      setFiltrosAplicados(valor);
    } catch (error) {
      console.error("Erro ao carregar indicadores analíticos:", error);
      setErro("Não foi possível carregar os indicadores. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    let ativo = true;

    const valorInicial: FiltrosAnaliticosValor = {
      ...FILTROS_INICIAIS,
      municipio: municipioInicial ?? "todos",
    };

    const filtroApuracao = paraFiltroApuracao(valorInicial);

    buscarIndicadores(filtroApuracao)
      .then(async (resultado) => {
        if (!ativo) return;

        if (!resultado) {
          setSemDados(true);
          setIndicadores(null);
          setGraficoColuna(null);
          setGraficoPizza(null);
        } else {
          setIndicadores(resultado);

          try {
            const [coluna, pizza] = await Promise.all([
              buscarGraficoColuna(filtroApuracao),
              buscarGraficoPizza(filtroApuracao),
            ]);

            if (!ativo) return;

            setGraficoColuna(coluna);
            setGraficoPizza(pizza);
          } catch (erroGrafico) {
            if (!ativo) return;

            console.error("Erro ao carregar gráficos:", erroGrafico);
            setErroGraficos("Não foi possível carregar os gráficos agora.");
            setGraficoColuna(null);
            setGraficoPizza(null);
          }
        }

        setFiltrosAplicados(valorInicial);
      })
      .catch((error: unknown) => {
        if (!ativo) return;

        console.error("Erro ao carregar indicadores analíticos:", error);
        setErro("Não foi possível carregar os indicadores. Tente novamente.");
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [municipioInicial]);

  function aplicarFiltros() {
    onMunicipioChange?.(filtros.municipio);
    void carregar(filtros);
  }

  function limparFiltros() {
    setFiltros(FILTROS_INICIAIS);
    onMunicipioChange?.(FILTROS_INICIAIS.municipio);
    void carregar(FILTROS_INICIAIS);
  }

  async function exportarExcel() {
    setExportando(true);
    setErroExportacao(null);

    try {
      await baixarRelatorioAnalitico(
        paraFiltroApuracao(filtrosAplicados),
      );
    } catch (error) {
      setErroExportacao(
        error instanceof Error
          ? error.message
          : "Não foi possível gerar a exportação agora.",
      );
    } finally {
      setExportando(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-6">
      <FiltrosAnaliticos
        valor={filtros}
        onChange={setFiltros}
        onAplicar={aplicarFiltros}
        onLimpar={limparFiltros}
        carregando={carregando}
      />

      {erro ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-4 rounded-lg border border-destructive/30 bg-destructive/10 p-4"
        >
          <div className="flex items-center gap-2 text-sm text-destructive">
            <AlertTriangle className="size-4 shrink-0" />
            {erro}
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={() => void carregar(filtrosAplicados)}
          >
            Tentar novamente
          </Button>
        </div>
      ) : null}

      {carregando ? (
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, indice) => (
              <Skeleton
                key={indice}
                className="h-28 w-full rounded-xl"
              />
            ))}
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Skeleton className="h-80 w-full rounded-xl" />
            <Skeleton className="h-80 w-full rounded-xl" />
          </div>
        </div>
      ) : semDados ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-12 text-center">
          <Info className="size-6 text-muted-foreground" />

          <p className="font-medium">
            Não encontramos dados para o município e período selecionados.
          </p>

          <p className="max-w-md text-sm text-muted-foreground">
            Ajuste os filtros acima ou escolha outro município para continuar a análise.
          </p>
        </div>
      ) : indicadores ? (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              titulo="Total de empresas"
              valor={indicadores.totalEmpresas.toLocaleString("pt-BR")}
              descricao="participantes das compras consideradas"
              icon={Landmark}
            />

            <MetricCard
              titulo="Participação de MPE (ME + EPP)"
              valor={formatarPercentual(indicadores.percentualMeEpp)}
              descricao="em número de empresas"
              icon={Percent}
            />

            <MetricCard
              titulo="Valor total das compras"
              valor={formatarCentavos(indicadores.valorTotalCentavos)}
              descricao={`${formatarPercentual(indicadores.percentualValorMeEpp)} do valor foi para ME + EPP`}
              icon={Building2}
            />

            <MetricCard
              titulo="Participação de Microempresa"
              valor={formatarPercentual(indicadores.percentualMe)}
              descricao="percentual isolado, em número de empresas"
              icon={Percent}
            />
          </div>

          {erroGraficos ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertTriangle className="size-4 shrink-0" />
              {erroGraficos}
            </div>
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              {graficoColuna ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Valor das compras por porte
                    </CardTitle>
                  </CardHeader>

                  <CardContent>
                    <GraficoPlotly figura={graficoColuna} />
                  </CardContent>
                </Card>
              ) : null}

              {graficoPizza ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Empresas vencedoras por porte
                    </CardTitle>
                  </CardHeader>

                  <CardContent>
                    <GraficoPlotly figura={graficoPizza} />
                  </CardContent>
                </Card>
              ) : null}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-xs text-muted-foreground">
            <p>Fonte: despesas empenhadas municipais (TCE-CE).</p>

            {permitirExportacao ? (
              <div className="flex flex-col items-end gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void exportarExcel()}
                  disabled={exportando}
                  className="gap-2"
                >
                  {exportando ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Download className="size-4" />
                  )}

                  Exportar Excel
                </Button>

                {erroExportacao ? (
                  <span className="text-destructive">
                    {erroExportacao}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}