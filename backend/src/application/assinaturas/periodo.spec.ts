import { proximaCobranca } from './periodo';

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
