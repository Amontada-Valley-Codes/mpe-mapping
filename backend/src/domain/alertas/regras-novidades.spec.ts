import { describe, expect, it } from '@jest/globals';

import { criarLicitacao } from '../../testing/builders/licitacao-pncp.builder';
import { paraInstante } from './datas-alerta';
import {
  JANELA_PRIMEIRO_RESUMO_DIAS,
  MAX_NOVIDADES_POR_EMAIL,
  estaDisponivel,
  resumoDevido,
  selecionarNovidades,
} from './regras-novidades';

const agora = paraInstante('2026-10-28T10:00:00.000');
const AMONTADA = '2300754';

const publicada = (numero: string, publicacao: string, extra = {}) =>
  criarLicitacao({
    numeroControlePncp: numero,
    dataPublicacao: paraInstante(publicacao),
    ...extra,
  });

const criterios = (extra = {}) => ({
  codigoMunicipio: AMONTADA,
  ultimoResumoEm: paraInstante('2026-10-27T12:00:00.000'),
  acompanhadas: new Set<string>(),
  agora,
  ...extra,
});

const numeros = (itens: { numeroControlePncp: string }[]) =>
  itens.map((i) => i.numeroControlePncp);

describe('estaDisponivel', () => {
  it('deve aceitar prazo no futuro', () => {
    expect(estaDisponivel(criarLicitacao(), agora)).toBe(true);
  });

  it('deve aceitar prazo nulo', () => {
    expect(
      estaDisponivel(criarLicitacao({ dataEncerramentoProposta: null }), agora),
    ).toBe(true);
  });

  it('deve recusar prazo vencido', () => {
    expect(
      estaDisponivel(
        criarLicitacao({
          dataEncerramentoProposta: paraInstante('2026-10-28T09:00:00'),
        }),
        agora,
      ),
    ).toBe(false);
  });

  it('deve recusar licitação homologada, mesmo sem prazo', () => {
    expect(
      estaDisponivel(
        criarLicitacao({
          dataEncerramentoProposta: null,
          valorHomologado: 100,
        }),
        agora,
      ),
    ).toBe(false);
  });
});

describe('selecionarNovidades', () => {
  it('deve trazer só o município da empresa', () => {
    const { itens } = selecionarNovidades(
      [
        publicada('daqui', '2026-10-27T15:00:00'),
        publicada('de-fora', '2026-10-27T15:00:00', { codigoIbge: '2304400' }),
      ],
      criterios(),
    );

    expect(numeros(itens)).toEqual(['daqui']);
  });

  it('deve trazer só o que foi publicado depois do último resumo', () => {
    const { itens } = selecionarNovidades(
      [
        publicada('antes', '2026-10-27T09:00:00'),
        publicada('no-corte', '2026-10-27T12:00:00'),
        publicada('depois', '2026-10-27T15:00:00'),
      ],
      criterios(),
    );

    expect(numeros(itens)).toEqual(['depois']);
  });

  it(`no primeiro resumo deve olhar só ${JANELA_PRIMEIRO_RESUMO_DIAS} dias para trás`, () => {
    const { itens } = selecionarNovidades(
      [
        publicada('velha', '2026-10-20T09:00:00'),
        publicada('recente', '2026-10-22T09:00:00'),
      ],
      criterios({ ultimoResumoEm: null }),
    );

    expect(numeros(itens)).toEqual(['recente']);
  });

  it('não deve repetir o que a empresa já acompanha', () => {
    const { itens } = selecionarNovidades(
      [
        publicada('acompanhada', '2026-10-27T15:00:00'),
        publicada('nova', '2026-10-27T16:00:00'),
      ],
      criterios({ acompanhadas: new Set(['acompanhada']) }),
    );

    expect(numeros(itens)).toEqual(['nova']);
  });

  it('deve descartar encerradas e homologadas, e manter as sem prazo', () => {
    const { itens } = selecionarNovidades(
      [
        publicada('encerrada', '2026-10-27T15:00:00', {
          dataEncerramentoProposta: paraInstante('2026-10-28T09:00:00'),
        }),
        publicada('homologada', '2026-10-27T15:00:00', { valorHomologado: 10 }),
        publicada('sem-prazo', '2026-10-27T15:00:00', {
          dataEncerramentoProposta: null,
        }),
      ],
      criterios(),
    );

    expect(numeros(itens)).toEqual(['sem-prazo']);
  });

  it('não deve trazer nada quando a empresa não tem código de município', () => {
    expect(
      selecionarNovidades(
        [publicada('A', '2026-10-27T15:00:00')],
        criterios({ codigoMunicipio: null }),
      ),
    ).toEqual({ itens: [], restantes: 0 });
  });

  it('deve ordenar da mais recente para a mais antiga', () => {
    const { itens } = selecionarNovidades(
      [
        publicada('B', '2026-10-27T14:00:00'),
        publicada('C', '2026-10-27T16:00:00'),
        publicada('A', '2026-10-27T15:00:00'),
      ],
      criterios(),
    );

    expect(numeros(itens)).toEqual(['C', 'A', 'B']);
  });

  it('deve considerar a mesma licitação uma vez só', () => {
    const { itens } = selecionarNovidades(
      [
        publicada('A', '2026-10-27T15:00:00'),
        publicada('A', '2026-10-27T15:00:00'),
      ],
      criterios(),
    );

    expect(itens).toHaveLength(1);
  });

  describe('limite por e-mail', () => {
    const muitas = Array.from({ length: 12 }, (_, i) =>
      publicada(`L${String(i).padStart(2, '0')}`, `2026-10-27T${10 + i}:00:00`),
    );

    // Corte anterior a todas, para o limite ser o único filtro em jogo.
    const semCorte = { ultimoResumoEm: paraInstante('2026-10-26T00:00:00') };

    it(`deve listar no máximo ${MAX_NOVIDADES_POR_EMAIL} e contar o resto`, () => {
      const { itens, restantes } = selecionarNovidades(
        muitas,
        criterios(semCorte),
      );

      expect(itens).toHaveLength(MAX_NOVIDADES_POR_EMAIL);
      expect(restantes).toBe(2);
      // Ficam as mais recentes.
      expect(itens[0].numeroControlePncp).toBe('L11');
    });

    it('deve aceitar outro limite', () => {
      const { itens, restantes } = selecionarNovidades(
        muitas,
        criterios({ ...semCorte, limite: 3 }),
      );

      expect(itens).toHaveLength(3);
      expect(restantes).toBe(9);
    });

    it('não deve acusar restantes quando cabe tudo', () => {
      expect(
        selecionarNovidades(muitas.slice(0, 4), criterios(semCorte)).restantes,
      ).toBe(0);
    });
  });
});

describe('resumoDevido', () => {
  const em = paraInstante;

  it.each([
    ['DIARIA', null, true],
    ['DIARIA', '2026-10-27T10:00:00', true],
    ['DIARIA', '2026-10-28T08:00:00', false],
    ['DIARIA', '2026-10-27T23:59:00', true],
    ['SEMANAL', null, true],
    ['SEMANAL', '2026-10-22T10:00:00', false],
    ['SEMANAL', '2026-10-21T23:00:00', true],
    ['SEMANAL', '2026-10-21T10:00:00', true],
  ] as const)(
    'frequência %s com último resumo em %s: devido = %s',
    (frequencia, ultimo, esperado) => {
      expect(
        resumoDevido(
          frequencia,
          ultimo === null ? null : em(ultimo),
          em('2026-10-28T10:00:00'),
        ),
      ).toBe(esperado);
    },
  );
});
