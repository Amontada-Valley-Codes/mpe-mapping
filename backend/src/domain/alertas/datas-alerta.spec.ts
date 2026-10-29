import { describe, expect, it } from '@jest/globals';

import { diaCivil, diferencaEmDias, paraInstante } from './datas-alerta';

describe('paraInstante', () => {
  it('deve ler data sem fuso como horário de Fortaleza (-03:00)', () => {
    expect(paraInstante('2026-10-01T14:54:02.000').toISOString()).toBe(
      '2026-10-01T17:54:02.000Z',
    );
  });

  it('deve aceitar data sem milissegundos', () => {
    expect(paraInstante('2026-10-01T14:54:02').toISOString()).toBe(
      '2026-10-01T17:54:02.000Z',
    );
  });

  it.each([
    ['2026-10-01T14:54:02.000Z', '2026-10-01T14:54:02.000Z'],
    ['2026-10-01T14:54:02.000+00:00', '2026-10-01T14:54:02.000Z'],
    ['2026-10-01T14:54:02.000-03:00', '2026-10-01T17:54:02.000Z'],
  ])(
    'deve respeitar o fuso quando a data já traz um (%s)',
    (entrada, saida) => {
      expect(paraInstante(entrada).toISOString()).toBe(saida);
    },
  );

  it('deve rejeitar data inválida', () => {
    expect(() => paraInstante('não é data')).toThrow(RangeError);
  });
});

describe('diaCivil', () => {
  it('deve usar o dia de Fortaleza, não o de UTC', () => {
    // 22h em Fortaleza já é 01h do dia seguinte em UTC.
    const noite = paraInstante('2026-10-28T22:00:00.000');

    expect(noite.toISOString()).toBe('2026-10-29T01:00:00.000Z');
    expect(diaCivil(noite)).toBe('2026-10-28');
  });

  it('deve tratar a madrugada de Fortaleza como o mesmo dia', () => {
    expect(diaCivil(paraInstante('2026-10-28T00:30:00.000'))).toBe(
      '2026-10-28',
    );
  });

  it('deve mostrar o dia anterior quando em UTC já virou o dia', () => {
    expect(diaCivil(new Date('2026-10-28T02:30:00.000Z'))).toBe('2026-10-27');
  });
});

describe('diferencaEmDias', () => {
  const em = paraInstante;

  it.each([
    ['mesmo dia', '2026-10-28T08:00:00', '2026-10-28T20:00:00', 0],
    [
      'virada de dia com 2 minutos',
      '2026-10-28T23:59:00',
      '2026-10-29T00:01:00',
      1,
    ],
    [
      'menos de 24h, mas dia seguinte',
      '2026-10-28T10:00:00',
      '2026-10-29T08:00:00',
      1,
    ],
    [
      'mais de 24h, mas ainda dia seguinte',
      '2026-10-28T08:00:00',
      '2026-10-29T20:00:00',
      1,
    ],
    ['virada de mês', '2026-10-30T10:00:00', '2026-11-02T10:00:00', 3],
    ['no passado', '2026-10-28T10:00:00', '2026-10-25T10:00:00', -3],
  ])('%s', (_nome, de, ate, esperado) => {
    expect(diferencaEmDias(em(de), em(ate))).toBe(esperado);
  });
});
