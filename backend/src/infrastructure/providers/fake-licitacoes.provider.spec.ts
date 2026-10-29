import { describe, expect, it } from '@jest/globals';

import { paraInstante } from '../../domain/alertas/datas-alerta';
import { criarLicitacao } from '../../testing/builders/licitacao-pncp.builder';
import { FakeLicitacoesProvider } from './fake-licitacoes.provider';

describe('FakeLicitacoesProvider', () => {
  const desde = paraInstante('2026-10-01T00:00:00');

  function criarFake() {
    const fake = new FakeLicitacoesProvider();

    fake.licitacoes = [
      criarLicitacao({
        numeroControlePncp: 'antiga',
        dataPublicacao: paraInstante('2026-09-20T10:00:00'),
      }),
      criarLicitacao({
        numeroControlePncp: 'nova-1',
        dataPublicacao: paraInstante('2026-10-10T10:00:00'),
      }),
      criarLicitacao({
        numeroControlePncp: 'nova-2',
        dataPublicacao: paraInstante('2026-10-12T10:00:00'),
      }),
      criarLicitacao({
        numeroControlePncp: 'outro-municipio',
        codigoIbge: '2304400',
        dataPublicacao: paraInstante('2026-10-11T10:00:00'),
      }),
    ];

    return fake;
  }

  it('deve listar as publicadas depois do corte, do município, mais recentes primeiro', async () => {
    const lista = await criarFake().listarPublicadasDesde({
      codigoIbge: '2300754',
      desde,
    });

    expect(lista.map((l) => l.numeroControlePncp)).toEqual([
      'nova-2',
      'nova-1',
    ]);
  });

  it('deve buscar só os números pedidos', async () => {
    const lista = await criarFake().buscarPorNumeros(['antiga', 'inexistente']);

    expect(lista.map((l) => l.numeroControlePncp)).toEqual(['antiga']);
  });

  it('deve simular o serviço fora do ar', async () => {
    const fake = criarFake();
    const erro = new Error('fora do ar');
    fake.erro = erro;

    await expect(
      fake.listarPublicadasDesde({ codigoIbge: '2300754', desde }),
    ).rejects.toBe(erro);
    await expect(fake.buscarPorNumeros(['antiga'])).rejects.toBe(erro);
  });
});
