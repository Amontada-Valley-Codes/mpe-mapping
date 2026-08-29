import {
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';

import { StatusCadastro } from '../../domain/enums';
import { RegistroNaoEncontradoError } from '../../domain/errors/persistence.errors';
import { FakeEmpresaRepository } from '../../testing/fakes/fake-empresa.repository';

import { BuscarEmpresaService } from './buscar-empresa.service';

describe('BuscarEmpresaService', () => {
  let empresas: FakeEmpresaRepository;
  let service: BuscarEmpresaService;

  beforeEach(() => {
    empresas = new FakeEmpresaRepository();
    service = new BuscarEmpresaService(empresas);
  });

  it('deve buscar uma empresa usando um fake repository', async () => {
    const empresa = await empresas.criar({
      usuarioId: crypto.randomUUID(),
      cnpj: '12345678000190',
      razaoSocial: 'Empresa Teste LTDA',
    });

    const resultado =
      await service.executar(empresa.id);

    expect(resultado.id).toBe(empresa.id);
    expect(resultado.cnpj).toBe(
      '12345678000190',
    );

    expect(resultado.statusCadastro).toBe(
      StatusCadastro.DOCUMENTOS_PENDENTES,
    );
  });

  it('deve lançar erro de domínio quando a empresa não existir', async () => {
    await expect(
      service.executar(crypto.randomUUID()),
    ).rejects.toBeInstanceOf(
      RegistroNaoEncontradoError,
    );
  });
});