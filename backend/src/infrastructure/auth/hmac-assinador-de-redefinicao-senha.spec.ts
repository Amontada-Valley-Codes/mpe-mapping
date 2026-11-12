import { describe, expect, it } from '@jest/globals';

import { HmacAssinadorDeRedefinicaoSenha } from './hmac-assinador-de-redefinicao-senha';

const assinador = new HmacAssinadorDeRedefinicaoSenha('x'.repeat(32));
const agora = new Date('2026-11-11T12:00:00Z');
const daquiUmaHora = new Date(agora.getTime() + 60 * 60 * 1000);

describe('HmacAssinadorDeRedefinicaoSenha', () => {
  it('confere o token com a senha atual e dentro do prazo', () => {
    const token = assinador.gerar('cm123', 'hash-atual', daquiUmaHora);

    expect(assinador.usuarioDo(token)).toBe('cm123');
    expect(assinador.confere(token, 'hash-atual', agora)).toBe(true);
  });

  it('recusa depois que a senha mudou (uso único)', () => {
    const token = assinador.gerar('cm123', 'hash-atual', daquiUmaHora);

    expect(assinador.confere(token, 'hash-novo', agora)).toBe(false);
  });

  it('recusa depois do prazo', () => {
    const token = assinador.gerar('cm123', 'hash-atual', daquiUmaHora);

    expect(assinador.confere(token, 'hash-atual', daquiUmaHora)).toBe(false);
  });

  it('recusa token alterado, de outro usuário ou com outro segredo', () => {
    const token = assinador.gerar('cm123', 'hash-atual', daquiUmaHora);
    const [, expira, assinatura] = token.split('.');
    const outroSegredo = new HmacAssinadorDeRedefinicaoSenha('y'.repeat(32));

    expect(
      assinador.confere(`cm999.${expira}.${assinatura}`, 'hash-atual', agora),
    ).toBe(false);
    expect(
      assinador.confere(
        `cm123.${Number(expira) + 9999}.${assinatura}`,
        'hash-atual',
        agora,
      ),
    ).toBe(false);
    expect(outroSegredo.confere(token, 'hash-atual', agora)).toBe(false);
    expect(assinador.confere('lixo', 'hash-atual', agora)).toBe(false);
    expect(assinador.usuarioDo('lixo')).toBeNull();
  });
});
