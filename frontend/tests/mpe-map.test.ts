import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ access: vi.fn(), http: vi.fn() }));
vi.mock("@/features/billing/server/gestor-access", () => ({
  getGestorAccess: mocks.access,
}));
vi.mock("@/shared/lib/http", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/lib/http")>()),
  http: mocks.http,
}));
import {
  getGestorMunicipios,
  getGestorMunicipiosPorteConhecido,
} from "@/features/analytics/api/gestor";
import { CE_CITIES } from "@/features/analytics/geo/ce-municipios";
import {
  municipalityShareSchema,
  type MunicipalityShare,
} from "@/features/analytics/gestor-contracts";
import {
  MAP_PENDING,
  metricColors,
  mpeMapData,
  reliableShares,
} from "@/features/analytics/mpe-map";
import {
  MAP_COLORS,
  MAP_EMPTY,
  mapScale,
} from "@/features/analytics/origin-map";

const row = (
  code: string,
  value: number,
  mpeValue: number,
  share: number | null = value > 0 ? (mpeValue / value) * 100 : null,
): MunicipalityShare => ({ code, name: null, value, mpeValue, share });
const ibgeOf = (code: string) => CE_CITIES.find((c) => c.code === code)!.ibge;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.access.mockResolvedValue({ premium: true });
});

describe("contorno e código do município", () => {
  it("cada município do mapa tem o código do TCE, sem repetição", () => {
    expect(CE_CITIES.every((c) => /^\d{3}$/.test(c.code))).toBe(true);
    expect(new Set(CE_CITIES.map((c) => c.code)).size).toBe(184);
    // Acaraú é o 004 no TCE e 2300200 no IBGE.
    expect(ibgeOf("004")).toBe("2300200");
  });
});

describe("contrato de analise/municipio", () => {
  it("converte a resposta e aceita share nulo (município sem despesa)", () => {
    const parsed = municipalityShareSchema.parse({
      data: [
        {
          codigo_municipio: "004",
          nome_municipio: "ACARAU",
          valor_pago: 1000,
          valor_mpe: 250,
          share_mpe: 25,
          percentual_valor: 10,
        },
        {
          codigo_municipio: "005",
          valor_pago: 0,
          valor_mpe: 0,
          share_mpe: null,
        },
      ],
    });
    expect(parsed[0]).toEqual({
      code: "004",
      name: "ACARAU",
      value: 1000,
      mpeValue: 250,
      share: 25,
    });
    expect(parsed[1]).toMatchObject({ code: "005", name: null, share: null });
  });

  it("recusa valor que não é número", () => {
    expect(
      municipalityShareSchema.safeParse({
        data: [{ codigo_municipio: "004", valor_pago: "muito" }],
      }).success,
    ).toBe(false);
  });
});

describe("chamadas da API do mapa", () => {
  it("pede o estado inteiro: ignora o município do filtro e mantém o período", async () => {
    mocks.http.mockResolvedValue({ data: [] });
    const result = await getGestorMunicipios({
      municipality: "004",
      startYear: 2024,
      endYear: 2025,
    });
    expect(result.ok).toBe(true);
    expect(mocks.http).toHaveBeenCalledWith(
      "/dashboard/analise/municipio?ano_inicio=2024&ano_fim=2025",
    );
  });

  it("a conferência do porte pede só ME, EPP e demais", async () => {
    mocks.http.mockResolvedValue({ data: [] });
    await getGestorMunicipiosPorteConhecido({
      municipality: "",
      startYear: 2025,
      endYear: 2025,
    });
    expect(mocks.http).toHaveBeenCalledWith(
      "/dashboard/analise/municipio?ano_inicio=2025&ano_fim=2025&porte=ME&porte=EPP&porte=DEMAIS",
    );
  });

  it("exige a assinatura do Gestor antes de consultar", async () => {
    mocks.access.mockResolvedValue({ premium: false });
    expect(await getGestorMunicipios({ municipality: "" })).toMatchObject({
      ok: false,
    });
    expect(mocks.http).not.toHaveBeenCalled();
  });
});

describe("mpeMapData", () => {
  it("casa por código (com ou sem zeros à esquerda) e calcula o porte conhecido", () => {
    const data = mpeMapData(
      [row("004", 1000, 300), row("2", 500, 100)],
      [row("004", 900, 300), row("002", 480, 100)],
      CE_CITIES,
    );
    expect(data.byIbge.get(ibgeOf("004"))).toEqual({
      value: 1000,
      mpeValue: 300,
      share: 30,
      known: 90,
      reliable: true,
    });
    expect(data.byIbge.get(ibgeOf("002"))?.known).toBeCloseTo(96);
    expect(data.reliableCount).toBe(2);
    expect(data.pendingCount).toBe(0);
  });

  it("marca como em consulta quem tem menos da metade do valor com porte conhecido", () => {
    const data = mpeMapData(
      [row("004", 1000, 10), row("005", 1000, 400)],
      [row("004", 200, 10), row("005", 950, 400)],
      CE_CITIES,
    );
    expect(data.byIbge.get(ibgeOf("004"))).toMatchObject({
      known: 20,
      reliable: false,
    });
    expect(data.byIbge.get(ibgeOf("005"))?.reliable).toBe(true);
    expect(data.pendingCount).toBe(1);
    expect(data.reliableCount).toBe(1);
    // o % de quem está em consulta não entra nas faixas de cor
    expect(reliableShares(data)).toEqual([40]);
  });

  it("município que não aparece na resposta de porte conhecido tem 0% conhecido", () => {
    const data = mpeMapData([row("004", 1000, 0)], [], CE_CITIES);
    expect(data.byIbge.get(ibgeOf("004"))).toMatchObject({
      known: 0,
      reliable: false,
    });
  });

  it("sem a conferência de porte (consulta falhou), nada fica em consulta", () => {
    const data = mpeMapData([row("004", 1000, 300)], undefined, CE_CITIES);
    expect(data.byIbge.get(ibgeOf("004"))?.reliable).toBe(true);
    expect(data.pendingCount).toBe(0);
  });

  it("ignora município sem despesa, sem share, código desconhecido e a linha do TCM", () => {
    const data = mpeMapData(
      [
        row("004", 0, 0, null),
        row("005", 100, 0, null),
        row("999", 100, 50),
        row("001", 100, 50),
      ],
      [],
      CE_CITIES,
    );
    expect(data.byIbge.size).toBe(0);
  });

  it("nunca passa de 100% conhecido (arredondamentos da fonte)", () => {
    const data = mpeMapData(
      [row("004", 1000, 300)],
      [row("004", 1000.4, 300)],
      CE_CITIES,
    );
    expect(data.byIbge.get(ibgeOf("004"))?.known).toBe(100);
  });
});

describe("escala de cores com 0% como valor", () => {
  it("0% é a faixa mais clara, não 'sem despesa'", () => {
    const scale = mapScale([0, 10, 20, 30, 40, 50, 60], { zeroIsValue: true });
    expect(scale.colorOf(0)).toBe(MAP_COLORS[0]);
    expect(scale.colorOf(60)).toBe(MAP_COLORS[4]);
    expect(scale.colorOf(undefined)).toBe(MAP_EMPTY);
  });

  it("sem a opção (valores em R$), zero continua sendo 'sem pagamento'", () => {
    expect(mapScale([0, 5, 10]).colorOf(0)).toBe(MAP_EMPTY);
  });

  it("a cor de 'porte em consulta' é diferente de todas as faixas e do cinza", () => {
    expect([...MAP_COLORS, MAP_EMPTY]).not.toContain(MAP_PENDING);
  });
});

describe("metricColors", () => {
  const data = () =>
    mpeMapData(
      [
        row("004", 1000, 100),
        row("005", 2000, 1000),
        row("006", 3000, 2400),
        row("007", 500, 5),
      ],
      [row("004", 960, 0), row("005", 1900, 0), row("006", 2900, 0)],
      CE_CITIES,
    );

  it("no percentual, quem está com o porte em consulta fica em bege e fora das faixas", () => {
    const colors = metricColors(data(), "share");
    expect(colors.fill(ibgeOf("007"))).toBe(MAP_PENDING);
    expect(colors.fill(ibgeOf("004"))).not.toBe(MAP_PENDING);
    expect(colors.fill(ibgeOf("004"))).not.toBe(MAP_EMPTY);
    // 10%, 50% e 80%: a legenda só tem os três confiáveis
    const mins = colors.legend.map((b) => b.min);
    expect(Math.min(...mins)).toBeCloseTo(10);
    expect(Math.max(...colors.legend.map((b) => b.max))).toBeCloseTo(80);
  });

  it("no valor pago, o porte não importa: todo município com despesa tem cor", () => {
    const colors = metricColors(data(), "value");
    expect(colors.fill(ibgeOf("007"))).not.toBe(MAP_PENDING);
    expect(colors.fill(ibgeOf("007"))).not.toBe(MAP_EMPTY);
    expect(colors.fill(ibgeOf("006"))).toBe(MAP_COLORS[4]);
    expect(colors.fill(ibgeOf("007"))).toBe(MAP_COLORS[0]);
    expect(Math.max(...colors.legend.map((b) => b.max))).toBe(3000);
  });

  it("município sem despesa fica cinza nas duas métricas", () => {
    for (const metric of ["share", "value"] as const)
      expect(metricColors(data(), metric).fill(ibgeOf("010"))).toBe(MAP_EMPTY);
  });
});
