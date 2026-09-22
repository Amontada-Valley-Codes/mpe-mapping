import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let analiseService: typeof import("@/features/analytics/services/analise.service");
let fetchMock: ReturnType<typeof vi.fn>;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const RESPOSTA_REAL_ANALISE = {
  data: {
    total_empresas: 3970,
    micro_empresas: 2355,
    pequenas_empresas: 736,
    me_epp: 3091,
    demais_empresas: 879,
    percentual_me: 59.3198992443325,
    percentual_epp: 18.53904282115869,
    percentual_me_epp: 77.85894206549119,
    valor_total: 5421447379.04,
    valor_me: 1548089706.31,
    valor_epp: 891991793.71,
    valor_me_epp: 2440081500.02,
    valor_demais: 2981365879.02,
    percentual_valor_me: 28.55491528507886,
    percentual_valor_epp: 16.453019486245555,
    percentual_valor_me_epp: 45.00793477132441,
    percentual_valor_demais: 54.99206522867559,
  },
};

async function carregarServico(): Promise<void> {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.atlas.test");

  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);

  analiseService = await import("@/features/analytics/services/analise.service");
}

describe("analise.service (sem dados de demonstração — API real apenas)", () => {
  beforeEach(async () => {
    await carregarServico();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("usa municipio_codigo (não o código IBGE) como parâmetro de consulta", async () => {
    fetchMock.mockResolvedValue(jsonResponse(RESPOSTA_REAL_ANALISE));

    await analiseService.buscarIndicadores({
      municipioCodigo: "057",
      anoInicio: 2025,
      anoFim: 2025,
    });

    const url = fetchMock.mock.calls[0][0] as string;

    expect(url).toContain("/mpe-mapping/analise");
    expect(url).toContain("municipio_codigo=057");
    expect(url).toContain("ano_inicio=2025");
    expect(url).not.toContain("municipio=");
  });

  it("converte os valores reais (float, em reais) para centavos inteiros", async () => {
    fetchMock.mockResolvedValue(jsonResponse(RESPOSTA_REAL_ANALISE));

    const resultado = await analiseService.buscarIndicadores({});

    expect(resultado?.totalEmpresas).toBe(3970);
    expect(resultado?.valorTotalCentavos).toBe(542144737904);
    expect(resultado?.valorMeCentavos).toBe(154808970631);
    expect(resultado?.percentualMeEpp).toBeCloseTo(77.859, 2);
  });

  it("retorna null quando a API responde com zero empresas no recorte", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        data: {
          total_empresas: 0,
          micro_empresas: 0,
          pequenas_empresas: 0,
          me_epp: 0,
          demais_empresas: 0,
          percentual_me: 0,
          percentual_epp: 0,
          percentual_me_epp: 0,
          valor_total: 0,
          valor_me: 0,
          valor_epp: 0,
          valor_me_epp: 0,
          valor_demais: 0,
          percentual_valor_me: 0,
          percentual_valor_epp: 0,
          percentual_valor_me_epp: 0,
          percentual_valor_demais: 0,
        },
      }),
    );

    const resultado = await analiseService.buscarIndicadores({});

    expect(resultado).toBeNull();
  });

  it("propaga o erro real quando a chamada falha, sem cair para dados fictícios", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: { message: "fora do ar" } }, 500));

    await expect(analiseService.buscarIndicadores({})).rejects.toThrow();
  });

  it("propaga o erro real quando a API está fora do ar (falha de rede)", async () => {
    fetchMock.mockRejectedValue(new Error("Falha de rede"));

    await expect(analiseService.buscarIndicadores({})).rejects.toThrow("Falha de rede");
  });

  it("busca os gráficos de coluna e pizza como a figura Plotly crua da API", async () => {
    const figuraFake = { data: [{ type: "bar" }], layout: { title: "teste" } };

    fetchMock.mockImplementation(() => jsonResponse({ data: figuraFake }));

    const coluna = await analiseService.buscarGraficoColuna({});
    const pizza = await analiseService.buscarGraficoPizza({});

    expect(coluna).toEqual(figuraFake);
    expect(pizza).toEqual(figuraFake);

    const urls = fetchMock.mock.calls.map((chamada) => chamada[0] as string);

    expect(urls[0]).toContain("/mpe-mapping/graficos/coluna");
    expect(urls[1]).toContain("/mpe-mapping/graficos/pizza");
  });

  it("propaga erro real quando o gráfico falha, sem gerar figura de demonstração", async () => {
    fetchMock.mockRejectedValue(new Error("Falha ao buscar gráfico"));

    await expect(analiseService.buscarGraficoColuna({})).rejects.toThrow(
      "Falha ao buscar gráfico",
    );
  });
});
