import { isValidCnpj } from './cnpj';

describe('isValidCnpj', () => {
  it('deve aceitar um CNPJ válido', () => {
    expect(isValidCnpj('11222333000181')).toBe(true);
  });

  it('deve rejeitar um CNPJ com dígitos verificadores inválidos', () => {
    expect(isValidCnpj('12345678000100')).toBe(false);
  });

  it('deve rejeitar um CNPJ com todos os dígitos iguais', () => {
    expect(isValidCnpj('11111111111111')).toBe(false);
  });

  it('deve rejeitar um CNPJ com quantidade incorreta de dígitos', () => {
    expect(isValidCnpj('123')).toBe(false);
  });
});
