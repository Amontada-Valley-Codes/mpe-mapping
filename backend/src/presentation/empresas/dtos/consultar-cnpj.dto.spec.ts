import { describe, expect, it } from '@jest/globals';
import { validate } from 'class-validator';
import { ConsultarCnpjDto } from './consultar-cnpj.dto';

describe('ConsultarCnpjDto', () => {
  it('deve aceitar um CNPJ com 14 dígitos', async () => {
    const dto = new ConsultarCnpjDto();
    dto.cnpj = '12345678000195';

    const erros = await validate(dto);

    expect(erros).toHaveLength(0);
  });

  it('deve aceitar um CNPJ formatado', async () => {
    const dto = new ConsultarCnpjDto();
    dto.cnpj = '12.345.678/0001-95';

    const erros = await validate(dto);

    expect(erros).toHaveLength(0);
  });

  it('deve rejeitar um CNPJ com quantidade incorreta de dígitos', async () => {
    const dto = new ConsultarCnpjDto();
    dto.cnpj = '123';

    const erros = await validate(dto);

    expect(erros).toHaveLength(1);
  });

  it('deve rejeitar um valor que não seja texto', async () => {
    const dto = new ConsultarCnpjDto();
    dto.cnpj = 12345678000195 as unknown as string;

    const erros = await validate(dto);

    expect(erros.length).toBeGreaterThan(0);
  });
});
