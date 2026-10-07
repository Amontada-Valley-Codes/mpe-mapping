import { apiFetch, isApiConfigured } from "@/lib/api/client";
import { EMPRESAS_DEMO } from "@/features/admin/lib/empresas-demo";
import type { EmpresaCadastro } from "@/features/admin/types/empresa-cadastro";

/**
 * Fila de curadoria administrativa (ERS Seções 9, 1.13/1.14 do backlog).
 *
 * Regras:
 * - A empresa nunca altera seu próprio estado — apenas o admin, aqui.
 * - Transições permitidas: PENDENTE → LIBERADO; LIBERADO → SUSPENSO;
 *   SUSPENSO → LIBERADO.
 * - O frontend nunca deve indicar que uma verificação automática aprovou
 *   um cadastro — a decisão é sempre humana/administrativa.
 * - Sem backend configurado, opera sobre um estoque em memória (por
 *   sessão) apenas para fins de demonstração; as decisões não persistem
 *   entre recarregamentos de página.
 */

let estoqueDemo: EmpresaCadastro[] | null = null;

function obterEstoqueDemo(): EmpresaCadastro[] {
  if (!estoqueDemo) {
    estoqueDemo = EMPRESAS_DEMO.map((empresa) => ({
      ...empresa,
      historico: [...empresa.historico],
    }));
  }

  return estoqueDemo;
}

function validarTransicao(
  atual: EmpresaCadastro["status"],
  destino: "LIBERADO" | "SUSPENSO",
): void {
  const permitido =
    (destino === "LIBERADO" && (atual === "PENDENTE" || atual === "SUSPENSO")) ||
    (destino === "SUSPENSO" && atual === "LIBERADO");

  if (!permitido) {
    throw new Error(`Transição de ${atual} para ${destino} não é permitida.`);
  }
}

export async function listarEmpresasCadastro(): Promise<EmpresaCadastro[]> {
  if (!isApiConfigured()) {
    return obterEstoqueDemo();
  }

  return apiFetch<EmpresaCadastro[]>("/admin/empresas");
}

export async function liberarEmpresa(
  id: string,
  usuarioAdmin: string,
): Promise<EmpresaCadastro> {
  if (!isApiConfigured()) {
    const estoque = obterEstoqueDemo();
    const empresa = estoque.find((item) => item.id === id);

    if (!empresa) {
      throw new Error("Empresa não encontrada.");
    }

    validarTransicao(empresa.status, "LIBERADO");

    empresa.status = "LIBERADO";
    empresa.historico = [
      ...empresa.historico,
      { data: new Date().toISOString(), usuarioAdmin, decisao: "LIBERAR" },
    ];

    return empresa;
  }

  return apiFetch<EmpresaCadastro>(`/admin/empresas/${id}/liberar`, {
    method: "POST",
  });
}

export async function suspenderEmpresa(
  id: string,
  usuarioAdmin: string,
  justificativa: string,
): Promise<EmpresaCadastro> {
  if (!justificativa.trim()) {
    throw new Error("Informe uma justificativa para suspender o acesso.");
  }

  if (!isApiConfigured()) {
    const estoque = obterEstoqueDemo();
    const empresa = estoque.find((item) => item.id === id);

    if (!empresa) {
      throw new Error("Empresa não encontrada.");
    }

    validarTransicao(empresa.status, "SUSPENSO");

    empresa.status = "SUSPENSO";
    empresa.historico = [
      ...empresa.historico,
      {
        data: new Date().toISOString(),
        usuarioAdmin,
        decisao: "SUSPENDER",
        justificativa,
      },
    ];

    return empresa;
  }

  return apiFetch<EmpresaCadastro>(`/admin/empresas/${id}/suspender`, {
    method: "POST",
    body: JSON.stringify({ justificativa }),
  });
}
