import { describe, expect, it } from '@jest/globals';
import { ThrottlerGuard } from '@nestjs/throttler';

import { EmpresasController } from './empresas.controller';

describe('EmpresasController - limite de requisições', () => {
  const rota = EmpresasController.prototype.consultarCnpj;

  it('a consulta de CNPJ (rota aberta) passa pelo ThrottlerGuard', () => {
    const guards = Reflect.getMetadata('__guards__', rota) as unknown[];

    expect(guards).toContain(ThrottlerGuard);
  });

  it('o limite é de 5 consultas por minuto', () => {
    expect(Reflect.getMetadata('THROTTLER:LIMITdefault', rota)).toBe(5);
    expect(Reflect.getMetadata('THROTTLER:TTLdefault', rota)).toBe(60_000);
  });
});
