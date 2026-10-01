import { EstadoAcesso } from '../../src/domain/enums';
import { ListarEmpresasService } from '../../src/application/auth/services/listar-empresas.service';
import { FakeUnitOfWork } from '../../src/testing/fakes/fake-unit-of-work';

describe('ATL-0403 — Listar empresas', () => {
  let service: ListarEmpresasService;
  let unitOfWork: FakeUnitOfWork;

  beforeEach(() => {
    unitOfWork = new FakeUnitOfWork();
    service = new ListarEmpresasService(unitOfWork);
  });

  it('deve listar todas as empresas', async () => {
    const empresa1 = await unitOfWork.empresas.criar({
      usuarioId: 'usr_01',
      cnpj: '12345678000199',
      razaoSocial: 'Empresa A LTDA',
    });

    const empresa2 = await unitOfWork.empresas.criar({
      usuarioId: 'usr_02',
      cnpj: '98765432000188',
      razaoSocial: 'Empresa B LTDA',
    });

    empresa1.cnaeSelecionado = '62';
    empresa1.estadoAcesso = EstadoAcesso.LIBERADO;

    empresa2.cnaeSelecionado = '47';
    empresa2.estadoAcesso = EstadoAcesso.PENDENTE;

    const resultado = await service.executar();

    expect(resultado).toHaveLength(2);

    expect(resultado).toEqual(
      expect.arrayContaining([
        {
          cnpj: '12345678000199',
          razaoSocial: 'Empresa A LTDA',
          ramo: '62',
          estadoAcesso: EstadoAcesso.LIBERADO,
        },
        {
          cnpj: '98765432000188',
          razaoSocial: 'Empresa B LTDA',
          ramo: '47',
          estadoAcesso: EstadoAcesso.PENDENTE,
        },
      ]),
    );
  });

  it('deve filtrar empresas pelo estado de acesso', async () => {
    const empresaLiberada = await unitOfWork.empresas.criar({
      usuarioId: 'usr_01',
      cnpj: '12345678000199',
      razaoSocial: 'Empresa Liberada LTDA',
    });

    const empresaSuspensa = await unitOfWork.empresas.criar({
      usuarioId: 'usr_02',
      cnpj: '98765432000188',
      razaoSocial: 'Empresa Suspensa LTDA',
    });

    empresaLiberada.estadoAcesso = EstadoAcesso.LIBERADO;
    empresaSuspensa.estadoAcesso = EstadoAcesso.SUSPENSO;

    const resultado = await service.executar(
      EstadoAcesso.LIBERADO,
    );

    expect(resultado).toEqual([
      {
        cnpj: '12345678000199',
        razaoSocial: 'Empresa Liberada LTDA',
        ramo: null,
        estadoAcesso: EstadoAcesso.LIBERADO,
      },
    ]);
  });

  it('deve retornar lista vazia quando não houver empresas no estado informado', async () => {
    const empresa = await unitOfWork.empresas.criar({
      usuarioId: 'usr_01',
      cnpj: '12345678000199',
      razaoSocial: 'Empresa Teste LTDA',
    });

    empresa.estadoAcesso = EstadoAcesso.PENDENTE;

    const resultado = await service.executar(
      EstadoAcesso.SUSPENSO,
    );

    expect(resultado).toEqual([]);
  });

  it('deve retornar somente os campos definidos pelo contrato', async () => {
    const empresa = await unitOfWork.empresas.criar({
      usuarioId: 'usr_01',
      cnpj: '12345678000199',
      razaoSocial: 'Empresa Teste LTDA',
    });

    empresa.cnaeSelecionado = '62';
    empresa.estadoAcesso = EstadoAcesso.LIBERADO;

    const resultado = await service.executar();

    expect(resultado[0]).toEqual({
      cnpj: '12345678000199',
      razaoSocial: 'Empresa Teste LTDA',
      ramo: '62',
      estadoAcesso: EstadoAcesso.LIBERADO,
    });

    expect(resultado[0]).not.toHaveProperty('id');
    expect(resultado[0]).not.toHaveProperty('usuarioId');
    expect(resultado[0]).not.toHaveProperty('statusCadastro');
  });
});