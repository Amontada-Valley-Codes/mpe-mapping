import { FakeOpenCnpjProvider } from '../../infrastructure/providers/fake-open-cnpj.provider';
import { CnpjNotFoundError } from '../../application/empresas/errors/cnpj-not-found.error';

describe('FakeOpenCnpjProvider', () => {
  it('deve retornar os dados da empresa pelo CNPJ', async () => {
    const provider = new FakeOpenCnpjProvider();

    const result = await provider.findByCnpj('11222333000181');

    expect(result).toEqual({
      cnpj: '11222333000181',
      razaoSocial: expect.any(String),
      porte: expect.any(String),
      municipio: expect.any(String),
      cnaePrincipal: expect.any(String),
    });
  });

  it('deve rejeitar quando o CNPJ não for localizado', async () => {
    const provider = new FakeOpenCnpjProvider();

    await expect(provider.findByCnpj('12345678000195')).rejects.toBeInstanceOf(
      CnpjNotFoundError,
    );
  });
});
