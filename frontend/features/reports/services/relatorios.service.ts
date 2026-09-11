import { apiDownload } from "@/lib/api/client";

export type FormatoRelatorio = "xlsx" | "pdf";

type RelatorioEmpresasInput = {
  formato: FormatoRelatorio;
  municipio: string;
  setor: string;
  porte: string;
};

function salvarArquivo(
  arquivo: Blob,
  nomeArquivo: string,
): void {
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

export async function baixarRelatorioEmpresas({
  formato,
  municipio,
  setor,
  porte,
}: RelatorioEmpresasInput): Promise<void> {
  const parametros = new URLSearchParams({
    formato,
  });

  if (municipio !== "todos") {
    parametros.set("municipio", municipio);
  }

  if (setor !== "todos") {
    parametros.set("setor", setor);
  }

  if (porte !== "todos") {
    parametros.set("porte", porte);
  }

  const arquivo = await apiDownload(
    `/relatorios/empresas/exportar?${parametros.toString()}`,
  );

  salvarArquivo(
    arquivo,
    `relatorio-empresas.${formato}`,
  );
}