import { apiDownload, isApiConfigured } from "@/lib/api/client";
import type { FiltroApuracao } from "@/features/analytics/types/indicadores";

export type FormatoRelatorio = "xlsx";

function salvarArquivo(arquivo: Blob, nomeArquivo: string): void {
  const url = URL.createObjectURL(arquivo);
  const link = document.createElement("a");

  link.href = url;
  link.download = nomeArquivo;

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}

/**
 * Exporta os indicadores analíticos filtrados em Excel.
 *
 * O ERS trata exportação como uma funcionalidade dentro da análise, não
 * como um módulo separado de relatórios. Sem backend configurado (modo de
 * demonstração), a exportação real não está disponível — isso é
 * comunicado ao usuário em vez de simular um arquivo.
 *
 * Aviso: `/relatorios/analitico/exportar` ainda não foi confirmado no
 * Swagger real (só os 4 endpoints de `/mpe-mapping/*` foram validados até
 * agora). Se o endpoint não existir, a chamada falha com um erro real,
 * exibido normalmente na tela — não é mascarada.
 */
export async function baixarRelatorioAnalitico(
  filtro: FiltroApuracao,
): Promise<void> {
  if (!isApiConfigured()) {
    throw new Error(
      "A exportação em Excel depende do backend real e não está disponível no modo de demonstração.",
    );
  }

  const parametros = new URLSearchParams({ formato: "xlsx" });

  if (filtro.municipioCodigo) {
    parametros.set("municipio_codigo", filtro.municipioCodigo);
  }

  if (filtro.anoInicio !== undefined) {
    parametros.set("ano_inicio", String(filtro.anoInicio));
  }

  if (filtro.anoFim !== undefined) {
    parametros.set("ano_fim", String(filtro.anoFim));
  }

  const arquivo = await apiDownload(
    `/relatorios/analitico/exportar?${parametros.toString()}`,
  );

  salvarArquivo(arquivo, "atlas-analise.xlsx");
}

export type StatusAcessoRelatorio = "PENDENTE" | "LIBERADO" | "SUSPENSO";

/**
 * Exporta o diretório de empresas cadastradas (uso administrativo), com
 * filtro opcional por status de acesso. Mesma regra de demo mode: sem
 * backend configurado, a exportação real não está disponível.
 *
 * Aviso: `/relatorios/admin/empresas` também não foi confirmado no
 * Swagger real ainda.
 */
export async function baixarRelatorioEmpresas(
  statusFiltro?: StatusAcessoRelatorio,
): Promise<void> {
  if (!isApiConfigured()) {
    throw new Error(
      "A exportação em Excel depende do backend real e não está disponível no modo de demonstração.",
    );
  }

  const parametros = new URLSearchParams({ formato: "xlsx" });

  if (statusFiltro) {
    parametros.set("status", statusFiltro);
  }

  const arquivo = await apiDownload(
    `/relatorios/admin/empresas?${parametros.toString()}`,
  );

  salvarArquivo(arquivo, "atlas-empresas.xlsx");
}
