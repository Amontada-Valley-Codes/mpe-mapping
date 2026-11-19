"use server";
import { z } from "zod";
import { getToken, requireRole } from "@/features/auth/server/session";
import { csrfHeaders } from "@/features/auth/server/csrf";
import { HttpError, http } from "@/shared/lib/http";
import type { Perfil } from "../demo";

/** Usuário da lista da admin: o mesmo formato para os dados reais e os de exemplo. */
export type UsuarioAdmin = {
  id: string;
  nome: string;
  email: string;
  perfil: Perfil;
  /** Empresa (perfil Empresa), órgão ou "—". */
  org: string;
  ultimoAcesso: Date | null;
  situacao: "ativo" | "inativo" | "pendencia";
};

export type TotaisUsuarios = Record<Perfil, number> & { todos: number };
export type PaginaUsuarios = {
  itens: UsuarioAdmin[];
  total: number;
  totais: TotaisUsuarios;
};

const PERFIL = {
  ADMIN: "admin",
  GESTOR: "gestor",
  MPE: "empresa",
  CADASTRADO: "gratis",
} as const satisfies Record<string, Perfil>;
const DO_PERFIL: Record<Perfil, string> = {
  admin: "ADMIN",
  gestor: "GESTOR",
  empresa: "MPE",
  gratis: "CADASTRADO",
};

const perfilSchema = z.enum(["ADMIN", "GESTOR", "MPE", "CADASTRADO"]);

// GET /admin/usuarios devolve o corpo direto (sem `data`).
const paginaSchema = z.object({
  itens: z.array(
    z.object({
      id: z.string(),
      nome: z.string(),
      email: z.string(),
      perfil: perfilSchema,
      status: z.enum(["PENDENTE", "ATIVO", "INATIVO", "BLOQUEADO"]),
      organizacao: z.string().nullable(),
      ultimoAcessoEm: z.string().nullable(),
    }),
  ),
  total: z.number(),
  totaisPorPerfil: z.record(perfilSchema, z.number()),
});

function totaisDe(t: Partial<Record<string, number>>): TotaisUsuarios {
  const totais = {
    admin: t.ADMIN ?? 0,
    gestor: t.GESTOR ?? 0,
    empresa: t.MPE ?? 0,
    gratis: t.CADASTRADO ?? 0,
  };
  return { ...totais, todos: Object.values(totais).reduce((a, b) => a + b, 0) };
}

async function pagina(q: URLSearchParams) {
  return paginaSchema.parse(
    await http(`/admin/usuarios?${q}`, {
      token: (await getToken()) ?? undefined,
    }),
  );
}

/** Uma página da lista; a busca e o perfil são aplicados no servidor. */
export async function listarUsuariosAdmin(filtro: {
  pagina: number;
  limite: number;
  busca?: string;
  perfil?: Perfil | "";
}): Promise<PaginaUsuarios> {
  await requireRole(["admin"]);
  const q = new URLSearchParams({
    pagina: String(Math.max(1, Math.trunc(filtro.pagina))),
    limite: String(Math.min(100, Math.max(1, Math.trunc(filtro.limite)))),
  });
  const busca = filtro.busca?.trim().slice(0, 100);
  if (busca) q.set("busca", busca);
  if (filtro.perfil && DO_PERFIL[filtro.perfil])
    q.set("perfil", DO_PERFIL[filtro.perfil]);
  const r = await pagina(q);
  return {
    total: r.total,
    totais: totaisDe(r.totaisPorPerfil),
    itens: r.itens.map((u) => ({
      id: u.id,
      nome: u.nome,
      email: u.email,
      perfil: PERFIL[u.perfil],
      org: u.organizacao ?? "—",
      ultimoAcesso: u.ultimoAcessoEm ? new Date(u.ultimoAcessoEm) : null,
      situacao:
        u.status === "ATIVO"
          ? "ativo"
          : u.status === "PENDENTE"
            ? "pendencia"
            : "inativo",
    })),
  };
}

/** Só os totais (uma página de 1 item): para a Visão geral. */
export async function totaisUsuariosAdmin(): Promise<TotaisUsuarios> {
  await requireRole(["admin"]);
  const r = await pagina(new URLSearchParams({ pagina: "1", limite: "1" }));
  return totaisDe(r.totaisPorPerfil);
}

const ID = /^[\w-]{1,80}$/;

/**
 * Desativa (ativo=false) ou reativa um usuário. Devolve o erro em vez de lançar:
 * em produção o Next esconde a mensagem de erros lançados por server actions.
 */
export async function alterarSituacaoUsuario(
  id: string,
  ativo: boolean,
): Promise<{ ok: true } | { ok: false; message: string }> {
  await requireRole(["admin"]);
  if (!ID.test(id)) return { ok: false, message: "Usuário inválido." };
  try {
    await http(`/admin/usuarios/${encodeURIComponent(id)}/situacao`, {
      method: "PATCH",
      body: { ativo },
      headers: await csrfHeaders(),
    });
    return { ok: true };
  } catch (erro) {
    return {
      ok: false,
      message:
        erro instanceof HttpError && erro.status < 500
          ? erro.message
          : "Não foi possível mudar a situação agora. Tente de novo.",
    };
  }
}
