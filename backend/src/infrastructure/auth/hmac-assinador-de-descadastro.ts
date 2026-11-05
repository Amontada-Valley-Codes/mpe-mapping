import { createHmac, timingSafeEqual } from 'node:crypto';

import type { AssinadorDeDescadastro } from '../../application/cadastro-leve/ports/assinador-de-descadastro';

export class HmacAssinadorDeDescadastro implements AssinadorDeDescadastro {
  constructor(private readonly segredo: string) {
    if (segredo.length < 32) {
      throw new Error('UNSUBSCRIBE_SECRET deve ter ao menos 32 caracteres.');
    }
  }

  gerar(usuarioId: string): string {
    const carga = Buffer.from(usuarioId, 'utf8').toString('base64url');

    return `${carga}.${this.assinar(carga)}`;
  }

  validar(token: string): string | null {
    const partes = token.split('.');

    if (partes.length !== 2) {
      return null;
    }

    const [carga, assinatura] = partes;

    const esperada = Buffer.from(this.assinar(carga));
    const recebida = Buffer.from(assinatura);

    if (
      esperada.length !== recebida.length ||
      !timingSafeEqual(esperada, recebida)
    ) {
      return null;
    }

    return Buffer.from(carga, 'base64url').toString('utf8');
  }

  private assinar(carga: string): string {
    return createHmac('sha256', this.segredo)
      .update(`unsubscribe:${carga}`)
      .digest('base64url');
  }
}
