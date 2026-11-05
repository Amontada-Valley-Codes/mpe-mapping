import { describe, expect, it } from '@jest/globals';

import { HmacAssinadorDeDescadastro } from './hmac-assinador-de-descadastro';

const segredo = 'a'.repeat(32);

describe('HmacAssinadorDeDescadastro', () => {
  it('valida um token que ele mesmo gerou', () => {
    const assinador = new HmacAssinadorDeDescadastro(segredo);

    expect(assinador.validar(assinador.gerar('usuario-1'))).toBe('usuario-1');
  });

  it('rejeita um token com o usuário trocado', () => {
    const assinador = new HmacAssinadorDeDescadastro(segredo);

    const [, assinatura] = assinador.gerar('usuario-1').split('.');
    const forjado = `${Buffer.from('usuario-2').toString('base64url')}.${assinatura}`;

    expect(assinador.validar(forjado)).toBeNull();
  });

  it('rejeita um token assinado com outro segredo', () => {
    const outro = new HmacAssinadorDeDescadastro('b'.repeat(32));
    const assinador = new HmacAssinadorDeDescadastro(segredo);

    expect(assinador.validar(outro.gerar('usuario-1'))).toBeNull();
  });

  it('rejeita lixo e formatos inválidos', () => {
    const assinador = new HmacAssinadorDeDescadastro(segredo);

    expect(assinador.validar('')).toBeNull();
    expect(assinador.validar('sem-ponto')).toBeNull();
    expect(assinador.validar('a.b.c')).toBeNull();
  });

  it('recusa segredo curto', () => {
    expect(() => new HmacAssinadorDeDescadastro('curto')).toThrow();
  });
});
