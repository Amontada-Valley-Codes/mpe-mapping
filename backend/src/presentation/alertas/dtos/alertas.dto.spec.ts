import { describe, expect, it } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import {
  AtualizarPreferenciaAlertaDto,
  NumeroControlePncpDto,
} from './alertas.dto';

async function erros<T extends object>(
  classe: new () => T,
  corpo: Record<string, unknown>,
): Promise<string[]> {
  const resultado = await validate(plainToInstance(classe, corpo));

  return resultado.map((erro) => erro.property);
}

describe('AtualizarPreferenciaAlertaDto', () => {
  it.each([
    [true, 'DIARIA'],
    [true, 'SEMANAL'],
    [false, 'DIARIA'],
  ])('deve aceitar ativo=%s e frequência %s', async (ativo, frequencia) => {
    expect(
      await erros(AtualizarPreferenciaAlertaDto, { ativo, frequencia }),
    ).toEqual([]);
  });

  it.each([
    ['ativo ausente', { frequencia: 'DIARIA' }, 'ativo'],
    ['ativo como texto', { ativo: 'true', frequencia: 'DIARIA' }, 'ativo'],
    ['frequência ausente', { ativo: true }, 'frequencia'],
    [
      'frequência desconhecida',
      { ativo: true, frequencia: 'MENSAL' },
      'frequencia',
    ],
    [
      'frequência em minúsculas',
      { ativo: true, frequencia: 'diaria' },
      'frequencia',
    ],
  ])('deve rejeitar %s', async (_nome, corpo, campo) => {
    expect(await erros(AtualizarPreferenciaAlertaDto, corpo)).toContain(campo);
  });
});

describe('NumeroControlePncpDto', () => {
  it.each([
    '07954480000179-1-025006/2026',
    '43008975000179-1-000015/2026',
    '41593983000102-1-000016/2026',
  ])('deve aceitar o número %s', async (numero) => {
    expect(
      await erros(NumeroControlePncpDto, { numeroControlePncp: numero }),
    ).toEqual([]);
  });

  it('deve aceitar com espaços nas pontas e limpá-los', async () => {
    const dto = plainToInstance(NumeroControlePncpDto, {
      numeroControlePncp: '  07954480000179-1-025006/2026  ',
    });

    expect(await validate(dto)).toEqual([]);
    expect(dto.numeroControlePncp).toBe('07954480000179-1-025006/2026');
  });

  it.each([
    ['vazio', ''],
    ['sem a barra do ano', '07954480000179-1-025006-2026'],
    ['CNPJ curto', '123-1-025006/2026'],
    ['ano com 2 dígitos', '07954480000179-1-025006/26'],
    ['com letras', 'abcdefghijklmn-1-025006/2026'],
    ['tentativa de injeção', "07954480000179-1-1/2026'; DROP TABLE x;--"],
    ['número', 12345],
    ['muito longo', `07954480000179-1-${'1'.repeat(70)}/2026`],
  ])('deve rejeitar o número %s', async (_nome, numero) => {
    expect(
      await erros(NumeroControlePncpDto, { numeroControlePncp: numero }),
    ).toContain('numeroControlePncp');
  });

  it('deve rejeitar quando o campo não é enviado', async () => {
    expect(await erros(NumeroControlePncpDto, {})).toContain(
      'numeroControlePncp',
    );
  });
});
