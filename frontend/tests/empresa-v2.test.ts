import { describe, expect, it, vi } from "vitest";
// Os cartões de etiquetas e alertas chamam a API no servidor.
// O perfil real usa a action do cadastro (server-only).
vi.mock("@/features/registration/cadastro-empresa", () => ({ statusCadastroEmpresa: vi.fn() }));
vi.mock("@/features/empresa/components/ContaPreferencias", () => ({
  AlertasCard: () => null,
  EtiquetasCard: () => null,
}));
import { buildOpportunityFixtures } from "@/features/oportunidades/fixtures";
import { daysUntil, deadline } from "@/features/oportunidades/format";
import { formatCnae } from "@/features/empresa/components/EmpresaProfile";

const today = new Date(2026, 9, 15); // 15/10/2026

describe("Prazos das oportunidades", () => {
  it("conta os dias a partir de hoje", () => {
    expect(daysUntil("2026-10-17", today)).toBe(2);
    expect(daysUntil("2026-10-15", today)).toBe(0);
    expect(daysUntil("2026-10-01", today)).toBe(-14);
  });

  it("destaca quando faltam até 3 dias e marca as encerradas", () => {
    const [o] = buildOpportunityFixtures(today);
    expect(deadline(o, today)).toMatchObject({ urgent: true, closed: false, text: "Propostas até 17/10 · faltam 2 dias" });
    const closed = buildOpportunityFixtures(today).find((x) => x.status === "Encerrada")!;
    expect(deadline(closed, today).closed).toBe(true);
  });

  it("gera datas relativas a hoje, para o exemplo não envelhecer", () => {
    const later = buildOpportunityFixtures(new Date(2027, 0, 1));
    expect(later[0].opening).toBe("2027-01-03");
  });
});

describe("CNAE", () => {
  it("aceita só 7 números e formata", () => {
    expect(formatCnae("6201501")).toBe("6201-5/01");
    expect(formatCnae("6201-5/01")).toBe("6201-5/01");
    expect(formatCnae("620150")).toBeNull();
  });
});
