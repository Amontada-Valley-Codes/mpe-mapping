import {
  describe,
  expect,
  it,
} from '@jest/globals';

import {
  AuditAction,
  AuditResource,
} from '../../domain/audit/audit-event';

import {
  AuditEventInvalidoError,
} from '../../domain/audit/audit-rules';

import {
  FakeAuditoriaRepository,
} from '../../testing/fakes/fake-auditoria.repository';

import {
  AuditService,
} from './audit.service';

describe('AuditService', () => {
  it('deve registrar auditoria válida', async () => {
    const repository =
      new FakeAuditoriaRepository();

    const service =
      new AuditService(repository);

    const auditoria =
      await service.registrar({
        autorId: 'admin-1',

        acao:
          AuditAction.CADASTRO_MPE_APROVADO,

        recurso:
          AuditResource.EMPRESA,

        recursoId: 'empresa-1',

        requestId: 'request-1',

        antes: {
          statusCadastro:
            'EM_ANALISE',
        },

        depois: {
          statusCadastro:
            'APROVADO',
        },
      });

    expect(auditoria.autorId)
      .toBe('admin-1');

    expect(auditoria.acao)
      .toBe(
        AuditAction.CADASTRO_MPE_APROVADO,
      );

    expect(auditoria.entidade)
      .toBe(AuditResource.EMPRESA);

    expect(auditoria.entidadeId)
      .toBe('empresa-1');

    expect(auditoria.requestId)
      .toBe('request-1');
  });

  it('deve remover dados sensíveis antes de registrar', async () => {
    const repository =
      new FakeAuditoriaRepository();

    const service =
      new AuditService(repository);

    const auditoria =
      await service.registrar({
        autorId: 'admin-1',

        acao:
          AuditAction.DOCUMENTO_VISUALIZADO,

        recurso:
          AuditResource.DOCUMENTO,

        recursoId: 'documento-1',

        requestId: 'request-2',

        metadados: {
          finalidade:
            'Conferência administrativa',

          storageKey:
            'documentos/privado.pdf',

          urlAssinada:
            'https://storage.exemplo',

          token:
            'segredo',

          cpf:
            '12345678900',
        },
      });

    expect(
      auditoria.metadados,
    ).toEqual({
      finalidade:
        'Conferência administrativa',
    });
  });

  it('deve recusar rejeição sem motivo', async () => {
    const repository =
      new FakeAuditoriaRepository();

    const service =
      new AuditService(repository);

    await expect(
      service.registrar({
        autorId: 'admin-1',

        acao:
          AuditAction.CADASTRO_MPE_REJEITADO,

        recurso:
          AuditResource.EMPRESA,

        recursoId: 'empresa-1',

        requestId: 'request-3',
      }),
    ).rejects.toBeInstanceOf(
      AuditEventInvalidoError,
    );

    expect(
      repository.auditorias,
    ).toHaveLength(0);
  });

  it('deve normalizar motivo antes de registrar', async () => {
    const repository =
      new FakeAuditoriaRepository();

    const service =
      new AuditService(repository);

    const auditoria =
      await service.registrar({
        autorId: 'admin-1',

        acao:
          AuditAction.CADASTRO_MPE_REJEITADO,

        recurso:
          AuditResource.EMPRESA,

        recursoId: 'empresa-1',

        requestId: 'request-4',

        motivo:
          '  Documento inválido.  ',
      });

    expect(
      auditoria.motivo,
    ).toBe(
      'Documento inválido.',
    );
  });
});