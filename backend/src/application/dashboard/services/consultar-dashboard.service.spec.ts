import { describe, expect, it, jest } from '@jest/globals';

import type { MpeMappingClient } from '../../../infrastructure/external/mpe-mapping/mpe-mapping.client';
import {
  ConsultarDashboardService,
  VALIDADE_COMPETENCIA_MS,
} from './consultar-dashboard.service';

/** Série mensal com valor até o mês informado ("2026-08"). */
const serie = (ate: string) => ({
  data: [
    { ano_mes: '2026-07', porte: 'ME', valor_pago: 10 },
    { ano_mes: ate, porte: 'ME', valor_pago: 10 },
  ],
});

function montar(competencias: string[]) {
  const fila = [...competencias];
  const cliente = {
    getAnaliseMensalAtual: jest.fn(async () => serie(fila.shift()!)),
    limparCache: jest.fn(() => 0),
  };
  const service = new ConsultarDashboardService(
    cliente as unknown as MpeMappingClient,
  );
  return { service, cliente };
}

describe('ConsultarDashboardService.ultimaCompetencia', () => {
  it('guarda a competência e só confere de novo depois da validade', async () => {
    const { service, cliente } = montar(['2026-08', '2026-08']);

    expect(await service.ultimaCompetencia(0)).toBe('2026-08');
    await service.ultimaCompetencia(VALIDADE_COMPETENCIA_MS - 1);
    expect(cliente.getAnaliseMensalAtual).toHaveBeenCalledTimes(1);

    await service.ultimaCompetencia(VALIDADE_COMPETENCIA_MS);
    expect(cliente.getAnaliseMensalAtual).toHaveBeenCalledTimes(2);
    expect(cliente.limparCache).not.toHaveBeenCalled();
  });

  it('limpa o cache quando a base ganha uma competência nova', async () => {
    const { service, cliente } = montar(['2026-08', '2026-09']);

    await service.ultimaCompetencia(0);
    expect(await service.ultimaCompetencia(VALIDADE_COMPETENCIA_MS)).toBe(
      '2026-09',
    );
    expect(cliente.limparCache).toHaveBeenCalledTimes(1);
  });
});
