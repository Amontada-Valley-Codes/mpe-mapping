import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ http: vi.fn() }));
vi.mock("@/shared/lib/http", async (original) => ({
  ...(await original<typeof import("@/shared/lib/http")>()),
  http: mocks.http,
}));
// usuarios.ts agora importa o CSRF (server-only).
vi.mock("@/features/auth/server/csrf", () => ({ csrfHeaders: vi.fn(async () => ({})) }));
vi.mock("@/features/auth/server/session", () => ({
  requireRole: vi.fn(async () => ({ id: "a1", role: "admin" })),
  getToken: vi.fn(async () => "token"),
}));
import {
  listarUsuariosAdmin,
  totaisUsuariosAdmin,
} from "@/features/admin/api/usuarios";

const usuario = (id: string, perfil: string, status: string, organizacao: string | null = null) => ({
  id,
  nome: `Pessoa ${id}`,
  email: `${id}@exemplo.com`,
  perfil,
  status,
  organizacao,
  criadoEm: "2026-11-01T10:00:00.000Z",
  ultimoAcessoEm: id === "u1" ? "2026-11-18T09:00:00.000Z" : null,
});
const totaisPorPerfil = { ADMIN: 1, GESTOR: 2, MPE: 3, CADASTRADO: 4 };

beforeEach(() => vi.clearAllMocks());

describe("Usuários da admin com dados reais", () => {
  it("converte perfil, situação, organização e último acesso", async () => {
    mocks.http.mockResolvedValueOnce({
      itens: [
        usuario("u1", "MPE", "ATIVO", "Empresa X LTDA"),
        usuario("u2", "CADASTRADO", "PENDENTE"),
        usuario("u3", "GESTOR", "BLOQUEADO"),
      ],
      total: 3,
      totaisPorPerfil,
    });

    const r = await listarUsuariosAdmin({ pagina: 1, limite: 20, perfil: "gratis" });
    const lista = r.itens;

    expect(String(mocks.http.mock.calls[0][0])).toContain("perfil=CADASTRADO");
    expect(r.totais.todos).toBe(10);

    expect(lista.map((u) => [u.perfil, u.situacao, u.org])).toEqual([
      ["empresa", "ativo", "Empresa X LTDA"],
      ["gratis", "pendencia", "—"],
      ["gestor", "inativo", "—"],
    ]);
    expect(lista[0].ultimoAcesso).toBeInstanceOf(Date);
    expect(lista[1].ultimoAcesso).toBeNull();
  });

  it("os totais vêm de uma página de 1 item e somam todos os perfis", async () => {
    mocks.http.mockResolvedValueOnce({ itens: [], total: 10, totaisPorPerfil });

    const totais = await totaisUsuariosAdmin();

    expect(mocks.http.mock.calls[0][0]).toContain("limite=1");
    expect(totais).toEqual({ admin: 1, gestor: 2, empresa: 3, gratis: 4, todos: 10 });
  });
});
