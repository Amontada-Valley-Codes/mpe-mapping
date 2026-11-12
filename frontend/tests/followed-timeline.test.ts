import { describe, expect, it } from "vitest";
import { buildTimeline } from "@/features/oportunidades/components/FollowedTimeline";
import type { Opportunity } from "@/features/oportunidades/types";

const op = (id: string, from: string, to: string, extra: Partial<Opportunity> = {}) =>
  ({
    id,
    number: id,
    title: id,
    agency: "",
    city: "",
    state: "CE",
    category: "",
    status: "Aberta",
    modality: "",
    value: 0,
    published: from,
    proposalsFrom: from,
    opening: to,
    description: "",
    requirements: [],
    items: [],
    documents: [],
    ...extra,
  }) as Opportunity;

const hoje = new Date(2026, 10, 10, 12, 0); // terça, 10/11/2026

describe("Linha do tempo das acompanhadas", () => {
  it("começa na segunda de 7 dias atrás e tem no mínimo 4 semanas à frente", () => {
    const { weeks, months } = buildTimeline([op("a", "2026-11-05", "2026-11-12")], hoje);
    expect(weeks[0]).toEqual({ left: 0, label: "02" }); // segunda, 02/11
    expect(weeks.length).toBeGreaterThanOrEqual(5);
    expect(months[0].label).toBe("nov 2026");
  });

  it("um prazo de anos não espreme as outras: sai pela borda direita", () => {
    const { rows, weeks } = buildTimeline(
      [op("curta", "2026-11-05", "2026-11-12"), op("longa", "2026-11-01", "2028-10-28")],
      hoje,
    );
    const [curta, longa] = rows;
    expect(weeks.length).toBeLessThanOrEqual(11); // ~60 dias, não 2 anos
    expect(curta.width).toBeGreaterThan(4); // barra legível
    expect(longa.cutRight).toBe(true);
    expect(longa.left + longa.width).toBeCloseTo(100);
    expect(curta.cutRight).toBe(false);
  });

  it("corta na borda esquerda a abertura anterior à janela", () => {
    const { rows } = buildTimeline([op("velha", "2026-06-01", "2026-11-20")], hoje);
    expect(rows[0].cutLeft).toBe(true);
    expect(rows[0].left).toBe(0);
  });

  it("marca o dia de hoje dentro da barra que ainda está aberta", () => {
    const { rows, today } = buildTimeline([op("a", "2026-11-05", "2026-11-12")], hoje);
    expect(today.left).toBeGreaterThan(rows[0].left);
    expect(today.left + today.width).toBeLessThan(rows[0].left + rows[0].width);
  });

  it("classifica urgente, suspensa e o texto do prazo", () => {
    const { rows } = buildTimeline(
      [
        op("u", "2026-11-01", "2026-11-12"),
        op("s", "2026-11-01", "2026-11-10", { suspended: true }),
        op("x", "2026-11-01", "2026-12-10"),
      ],
      hoje,
    );
    expect(rows.map((r) => [r.state, r.when])).toEqual([
      ["urgente", "faltam 2 dias"],
      ["suspensa", "vence hoje"],
      ["aberta", "faltam 30 dias"],
    ]);
  });
});
