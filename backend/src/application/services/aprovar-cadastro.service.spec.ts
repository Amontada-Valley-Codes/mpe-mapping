import {
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import {
  StatusCadastro,
} from '../../domain/enums';

import {
  AuditAction,
} from '../../domain/audit/audit-event';

import {
  FakeUnitOfWork,
} from '../../testing/fakes/fake-unit-of-work';

import {
  AprovarCadastroService,
} from './aprovar-cadastro.service';

describe('AprovarCadastroService', () => {
  it('deve aprovar cadastro e registrar auditoria na mesma transação', async () => {
    const unitOfWork =
      new FakeUnitOfWork();

    const empresa =
      await unitOfWork.empresas.criar({
        usuarioId: 'usuario-1',

        cnpj: '12345678000190',

        razaoSocial:
          'Empresa Teste LTDA',
      });

    await unitOfWork.empresas.atualizarStatus(
      empresa.id,
      StatusCadastro.EM_ANALISE,
    );

    const service =
      new AprovarCadastroService(
        unitOfWork,
      );

    const resultado =
      await service.executar({
        empresaId:
          empresa.id,

        adminId:
          'admin-1',

        requestId:
          'request-123',
      });

    expect(
      resultado.statusCadastro,
    ).toBe(
      StatusCadastro.APROVADO,
    );

    expect(
      unitOfWork.auditorias.auditorias,
    ).toHaveLength(1);

    const auditoria =
      unitOfWork.auditorias
        .auditorias[0];

    expect(
      auditoria.acao,
    ).toBe(
      AuditAction.CADASTRO_MPE_APROVADO,
    );

    expect(
      auditoria.autorId,
    ).toBe('admin-1');

    expect(
      auditoria.entidadeId,
    ).toBe(empresa.id);

    expect(
      auditoria.requestId,
    ).toBe('request-123');

    expect(
      auditoria.dadosAntes,
    ).toEqual({
      statusCadastro:
        StatusCadastro.EM_ANALISE,
    });

    expect(
      auditoria.dadosDepois,
    ).toEqual({
      statusCadastro:
        StatusCadastro.APROVADO,
    });
  });

  it('deve desfazer aprovação se o registro da auditoria falhar', async () => {
    const unitOfWork =
      new FakeUnitOfWork();

    const empresa =
      await unitOfWork.empresas.criar({
        usuarioId: 'usuario-1',

        cnpj: '12345678000190',

        razaoSocial:
          'Empresa Teste LTDA',
      });

    await unitOfWork.empresas.atualizarStatus(
      empresa.id,
      StatusCadastro.EM_ANALISE,
    );

    jest
      .spyOn(
        unitOfWork.auditorias,
        'registrar',
      )
      .mockRejectedValueOnce(
        new Error(
          'Falha ao registrar auditoria.',
        ),
      );

    const service =
      new AprovarCadastroService(
        unitOfWork,
      );

    await expect(
      service.executar({
        empresaId:
          empresa.id,

        adminId:
          'admin-1',

        requestId:
          'request-rollback',
      }),
    ).rejects.toThrow(
      'Falha ao registrar auditoria.',
    );

    const empresaDepois =
      await unitOfWork.empresas.buscarPorId(
        empresa.id,
      );

    expect(
      empresaDepois?.statusCadastro,
    ).toBe(
      StatusCadastro.EM_ANALISE,
    );

    expect(
      unitOfWork.auditorias.auditorias,
    ).toHaveLength(0);
  });
});