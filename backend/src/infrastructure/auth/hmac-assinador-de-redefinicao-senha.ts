import { createHmac, timingSafeEqual } from 'node:crypto';

import type { AssinadorDeRedefinicaoSenha } from '../../application/auth/ports/assinador-de-redefinicao-senha';

// Token: "<usuarioId>.<expira em segundos>.<assinatura>". O id é um cuid (sem ponto).
export class HmacAssinadorDeRedefinicaoSenha implements AssinadorDeRedefinicaoSenha {
  constructor(private readonly segredo: string) {
    if (segredo.length < 32) {
      throw new Error(
        'O segredo do link de senha deve ter ao menos 32 caracteres.',
      );
    }
  }

  gerar(usuarioId: string, senhaHash: string, expiraEm: Date): string {
    const carga = `${usuarioId}.${Math.floor(expiraEm.getTime() / 1000)}`;

    return `${carga}.${this.assinar(carga, senhaHash)}`;
  }

  usuarioDo(token: string): string | null {
    const partes = token.split('.');

    return partes.length === 3 && partes[0] ? partes[0] : null;
  }

  confere(token: string, senhaHash: string, agora: Date): boolean {
    const partes = token.split('.');

    if (partes.length !== 3) {
      return false;
    }

    const [usuarioId, expira, assinatura] = partes;

    if (!/^\d+$/.test(expira) || Number(expira) * 1000 <= agora.getTime()) {
      return false;
    }

    const esperada = Buffer.from(
      this.assinar(`${usuarioId}.${expira}`, senhaHash),
    );
    const recebida = Buffer.from(assinatura);

    return (
      esperada.length === recebida.length && timingSafeEqual(esperada, recebida)
    );
  }

  private assinar(carga: string, senhaHash: string): string {
    return createHmac('sha256', this.segredo)
      .update(`redefinir-senha:${carga}:${senhaHash}`)
      .digest('base64url');
  }
}
