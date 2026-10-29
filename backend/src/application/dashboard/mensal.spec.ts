import { mesesSemPublicacaoVazios, ultimaCompetencia } from './mensal';
import { ConsultarDashboardService } from './services/consultar-dashboard.service';
import { MpeMappingClient } from '../../infrastructure/external/mpe-mapping/mpe-mapping.client';

const resposta = (valores: [string, number][]) => ({
  data: valores.map(([mes, valor_total]) => ({ mes, valor_total })),
});

describe('Meses sem publicação (F3.3)', () => {
  it('tira os meses zerados depois da última carga', () => {
    const r = mesesSemPublicacaoVazios(
      resposta([
        ['2026-08', 20],
        ['2026-07', 10],
        ['2026-09', 0],
        ['2026-12', 0],
      ]),
    );
    expect(((r as { data: { mes: string }[] }).data).map((l) => l.mes)).toEqual([
      '2026-07',
      '2026-08',
    ]);
  });

  it('mantém um mês zerado no meio da série', () => {
    const r = mesesSemPublicacaoVazios(
      resposta([
        ['2026-01', 5],
        ['2026-02', 0],
        ['2026-03', 5],
      ]),
    );
    expect((r as { data: unknown[] }).data).toHaveLength(3);
  });

  it('não mexe numa resposta sem lista', () => {
    expect(mesesSemPublicacaoVazios({ erro: 'x' })).toEqual({ erro: 'x' });
  });

  it('encontra a última competência com valor', () => {
    expect(
      ultimaCompetencia(
        resposta([
          ['2026-08', 1],
          ['2026-09', 0],
          ['2025-12', 9],
        ]),
      ),
    ).toBe('2026-08');
    expect(ultimaCompetencia(resposta([]))).toBeNull();
  });
});

describe('ConsultarDashboardService.ultimaCompetencia', () => {
  it('consulta a base uma vez por hora', async () => {
    const getAnaliseMensal = jest
      .fn()
      .mockResolvedValue(resposta([['2026-08', 1]]));
    const service = new ConsultarDashboardService({
      getAnaliseMensal,
    } as unknown as MpeMappingClient);

    expect(await service.ultimaCompetencia(0)).toBe('2026-08');
    expect(await service.ultimaCompetencia(59 * 60 * 1000)).toBe('2026-08');
    expect(getAnaliseMensal).toHaveBeenCalledTimes(1);

    await service.ultimaCompetencia(61 * 60 * 1000);
    expect(getAnaliseMensal).toHaveBeenCalledTimes(2);
  });

  it('a série mensal entregue ao front já vem sem os zeros do fim', async () => {
    const service = new ConsultarDashboardService({
      getAnaliseMensal: jest.fn().mockResolvedValue(
        resposta([
          ['2026-08', 3],
          ['2026-09', 0],
        ]),
      ),
    } as unknown as MpeMappingClient);
    const r = await service.analiseMensal({ municipio_codigo: '007' });
    expect((r as { data: unknown[] }).data).toHaveLength(1);
  });
});
