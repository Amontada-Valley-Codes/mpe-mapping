import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { NotFoundException } from '@nestjs/common';

import {
  mesesSemPublicacaoVazios,
  ultimaCompetencia,
} from '../../../application/dashboard/mensal';
import { AnalisesController } from '../../../presentation/dashboard/controllers/analises.controller';
import { GraficosController } from '../../../presentation/dashboard/controllers/graficos.controller';
import { KpisController } from '../../../presentation/dashboard/controllers/kpis.controller';
import { PncpController } from '../../../presentation/dashboard/controllers/pncp.controller';
import { ConsultarDashboardService } from '../../../application/dashboard/services/consultar-dashboard.service';
import { MpeMappingClient } from './mpe-mapping.client';
import { ehAnalise, ehGrafico } from './rotas-dados';

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('Rotas novas do serviço de dados', () => {
  const originalUrl = process.env.MPE_MAPPING_API_URL;
  const originalCache = process.env.MPE_MAPPING_CACHE_TTL_MS;

  beforeEach(() => {
    process.env.MPE_MAPPING_API_URL = 'https://api-teste.local';
    process.env.MPE_MAPPING_CACHE_TTL_MS = '0';
  });

  afterEach(() => {
    process.env.MPE_MAPPING_API_URL = originalUrl;
    process.env.MPE_MAPPING_CACHE_TTL_MS = originalCache;
    jest.restoreAllMocks();
  });

  it('só aceita análises e gráficos do catálogo', () => {
    expect(ehAnalise('orgao')).toBe(true);
    expect(ehAnalise('mpe-anual')).toBe(false);
    expect(ehAnalise('../kpis')).toBe(false);
    expect(ehGrafico('ranking-orgaos')).toBe(true);
    expect(ehGrafico('ranking-municipios')).toBe(true);
    expect(ehGrafico('ranking-funcao')).toBe(true);
    expect(ehGrafico('qualquer')).toBe(false);
  });

  it('repassa filtros repetidos e os parâmetros da análise', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(json([{ grupo: 'ME' }]));
    const client = new MpeMappingClient();

    await client.getAnaliseNomeada('prazo', {
      municipio_codigo: '004',
      ano_inicio: 2025,
      elemento: ['30', '39'],
      porte: ['ME'],
      por: 'natureza',
    });

    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain('/analise/prazo?');
    expect(url).toContain('elemento=30&elemento=39');
    expect(url).toContain('porte=ME');
    expect(url).toContain('por=natureza');
  });

  it('recorte sem despesa responde 404 com a mensagem da fonte, não 502', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        json({ detail: 'Nenhuma despesa paga no recorte.' }, 404),
      );
    const client = new MpeMappingClient();

    const erro = await client
      .getKpis({ municipio_codigo: '999' })
      .catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(NotFoundException);
    expect((erro as NotFoundException).message).toBe(
      'Nenhuma despesa paga no recorte.',
    );
  });

  it('as rotas por nome recusam o que não está no catálogo', async () => {
    const dashboard = {
      analiseNomeada: jest.fn(async () => [{ orgao: 'SAÚDE' }]),
      graficoNomeado: jest.fn(async () => ({ data: [] })),
      kpi: jest.fn(async () => ({ chave: 'x' })),
    } as unknown as ConsultarDashboardService;

    const analises = new AnalisesController(dashboard);
    await expect(analises.porNome('orgao', {})).resolves.toEqual({
      data: [{ orgao: 'SAÚDE' }],
    });
    await expect(analises.porNome('nao-existe', {})).rejects.toBeInstanceOf(
      NotFoundException,
    );

    const graficos = new GraficosController(dashboard);
    await expect(graficos.porNome('outro', {})).rejects.toBeInstanceOf(
      NotFoundException,
    );

    const kpis = new KpisController(dashboard);
    await expect(kpis.um('share/../x', {})).rejects.toThrow(
      'Chave de KPI inválida.',
    );
  });

  it('PNCP: repassa os filtros e recusa nomes fora do catálogo', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(json([{ modalidade: 'Pregão' }]));
    const dashboard = new ConsultarDashboardService(new MpeMappingClient());
    const pncp = new PncpController(dashboard);

    await expect(
      pncp.analise('modalidade', {
        codigo_ibge: '2300754',
        data_inicio: '2026-10-01',
      }),
    ).resolves.toEqual({ data: [{ modalidade: 'Pregão' }] });

    const url = (fetchMock.mock.calls[0][0] as URL).toString();
    expect(url).toContain('/pncp/analise/modalidade?');
    expect(url).toContain('codigo_ibge=2300754');
    expect(url).toContain('data_inicio=2026-10-01');

    await expect(pncp.analise('../kpis', {})).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(pncp.grafico('outro', {})).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('mensal no formato novo: soma os portes de cada mês e corta o fim zerado', () => {
    const linhas = [
      { ano_mes: '2025-02', porte: 'ME', valor_pago: 0 },
      { ano_mes: '2025-01', porte: 'ME', valor_pago: 10 },
      { ano_mes: '2025-01', porte: 'EPP', valor_pago: 5 },
      { ano_mes: '2025-02', porte: 'EPP', valor_pago: 3 },
      { ano_mes: '2025-03', porte: 'ME', valor_pago: 0 },
    ];
    const r = mesesSemPublicacaoVazios(linhas) as typeof linhas;
    expect(r.map((l) => l.ano_mes)).toEqual([
      '2025-01',
      '2025-01',
      '2025-02',
      '2025-02',
    ]);
    expect(ultimaCompetencia(linhas)).toBe('2025-02');
  });
});
