import { proximaCobranca, valorDoCiclo } from './periodo';

const d = (iso: string) => new Date(`${iso}T12:00:00Z`);

describe('proximaCobranca', () => {
  it('cobra todo mês no dia em que a assinatura começou', () => {
    expect(proximaCobranca(d('2026-10-10'), d('2026-10-29'))).toEqual(
      d('2026-11-10'),
    );
    expect(proximaCobranca(d('2026-08-10'), d('2026-10-29'))).toEqual(
      d('2026-11-10'),
    );
  });

  it('no dia da cobrança, a próxima já é a do mês seguinte', () => {
    expect(proximaCobranca(d('2026-10-10'), d('2026-11-10'))).toEqual(
      d('2026-12-10'),
    );
  });

  it('dia 31 cai no último dia dos meses mais curtos', () => {
    expect(proximaCobranca(d('2026-01-31'), d('2026-02-01'))).toEqual(
      d('2026-02-28'),
    );
    expect(proximaCobranca(d('2026-01-31'), d('2026-03-01'))).toEqual(
      d('2026-03-31'),
    );
  });
});

describe('plano anual', () => {
  it('cobra de 12 em 12 meses, no mesmo dia', () => {
    expect(proximaCobranca(d('2026-10-10'), d('2026-10-29'), 'ANUAL')).toEqual(
      d('2027-10-10'),
    );
    expect(proximaCobranca(d('2025-03-05'), d('2026-10-29'), 'ANUAL')).toEqual(
      d('2027-03-05'),
    );
  });

  it('29 de fevereiro cai em 28 nos anos que não são bissextos', () => {
    expect(proximaCobranca(d('2028-02-29'), d('2028-03-01'), 'ANUAL')).toEqual(
      d('2029-02-28'),
    );
  });

  it('o valor do ano é 10 mensalidades, em centavos certos', () => {
    expect(valorDoCiclo(49.9, 'ANUAL')).toBe(499);
    expect(valorDoCiclo(29.9, 'ANUAL')).toBe(299);
    expect(valorDoCiclo(49.9, 'MENSAL')).toBe(49.9);
  });
});
