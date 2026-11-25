"use server";
import { z } from "zod";
import { getToken, requireRole } from "@/features/auth/server/session";
import { http } from "@/shared/lib/http";
import type { Assinatura, Cadastro, Porte } from "../demo";

/** Empresa da lista da admin: o mesmo formato para os dados reais e os de exemplo. */
export type EmpresaAdmin = {
  id: string;
  nome: string;
  cnpj: string;
  local: string;
  /** O backend não guarda o porte; só os dados de exemplo têm. */
  porte: Porte | null;
  cadastro: Cadastro;
  /** A listagem do backend ainda não traz a assinatura. */
  assinatura: Assinatura | null;
  desde: Date;
};

export type PaginaEmpresas = { itens: EmpresaAdmin[]; total: number };

// GET /admin/cadastros devolve o corpo direto (sem `data`).
const paginaSchema = z.object({
  itens: z.array(
    z.object({
      empresaId: z.string(),
      cnpj: z.string(),
      razaoSocial: z.string().nullable(),
      nomeFantasia: z.string().nullable(),
      statusCadastro: z.string(),
      municipio: z.string().nullable(),
      uf: z.string().nullable(),
      solicitadoEm: z.string(),
    }),
  ),
  total: z.number(),
});

/** O que não está aqui (rascunho, documentos, leitura, correção) é cadastro em andamento. */
const CADASTRO: Partial<Record<string, Cadastro>> = {
  APROVADO: "validado",
  EM_ANALISE: "revisao",
  REJEITADO: "rejeitado",
  BLOQUEADO: "bloqueado",
};
/** O caminho de volta: cada situação da tela vira os status do backend. */
const STATUS: Record<Cadastro, string> = {
  validado: "APROVADO",
  revisao: "EM_ANALISE",
  rejeitado: "REJEITADO",
  bloqueado: "BLOQUEADO",
  pendencia: "RASCUNHO,DOCUMENTOS_PENDENTES,PROCESSANDO,CORRECAO_NECESSARIA",
};

const cnpjFormatado = (cnpj: string) =>
  cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");

/** Uma página da lista; a busca e a situação são aplicadas no servidor. */
export async function listarEmpresasAdmin(filtro: {
  pagina: number;
  limite: number;
  busca?: string;
  cadastro?: Cadastro | "";
}): Promise<PaginaEmpresas> {
  await requireRole(["admin"]);
  const q = new URLSearchParams({
    pagina: String(Math.max(1, Math.trunc(filtro.pagina))),
    limite: String(Math.min(100, Math.max(1, Math.trunc(filtro.limite)))),
  });
  const busca = filtro.busca?.trim().slice(0, 100);
  if (busca) q.set("busca", busca);
  if (filtro.cadastro && STATUS[filtro.cadastro])
    q.set("status", STATUS[filtro.cadastro]);
  const r = paginaSchema.parse(
    await http(`/admin/cadastros?${q}`, {
      token: (await getToken()) ?? undefined,
    }),
  );
  return {
    total: r.total,
    itens: r.itens.map((e) => ({
      id: e.empresaId,
      nome: e.razaoSocial ?? e.nomeFantasia ?? cnpjFormatado(e.cnpj),
      cnpj: cnpjFormatado(e.cnpj),
      local: e.municipio ? `${e.municipio}${e.uf ? `/${e.uf}` : ""}` : "—",
      porte: null,
      cadastro: CADASTRO[e.statusCadastro] ?? "pendencia",
      assinatura: null,
      desde: new Date(e.solicitadoEm),
    })),
  };
}
