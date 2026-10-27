import {
  describe,
  expect,
  it,
} from '@jest/globals';

import {
  AuditAction,
  AuditResource,
  type AuditEvent,
} from './audit-event';

import {
  AuditEventInvalidoError,
  validarAuditEvent,
} from './audit-rules';

function criarEvento(
  overrides: Partial<AuditEvent> = {},
): AuditEvent {
  return {
    autorId: 'admin-1',
    acao: AuditAction.CADASTRO_MPE_APROVADO,
    recurso: AuditResource.EMPRESA,
    recursoId: 'empresa-1',
    requestId: 'request-123',
    ...overrides,
  };
}

describe('validarAuditEvent', () => {
  it('deve aceitar um evento válido', () => {
    expect(() =>
      validarAuditEvent(criarEvento()),
    ).not.toThrow();
  });

  it('deve aceitar o início de cadastro sem motivo e sem autor', () => {
    expect(() =>
      validarAuditEvent(
        criarEvento({
          autorId: null,
          acao: AuditAction.CADASTRO_MPE_INICIADO,
          recurso: AuditResource.EMPRESA,
        }),
      ),
    ).not.toThrow();
  });

  it('deve aceitar a confirmação de cadastro sem motivo', () => {
    expect(() =>
      validarAuditEvent(
        criarEvento({
          autorId: 'usuario-1',
          acao: AuditAction.CADASTRO_MPE_CONFIRMADO,
          recurso: AuditResource.EMPRESA,
        }),
      ),
    ).not.toThrow();
  });

  it('deve manter o valor textual CADASTRO_MPE_INICIADO', () => {
    expect(AuditAction.CADASTRO_MPE_INICIADO).toBe('CADASTRO_MPE_INICIADO');
  });

  it('deve recusar rejeição sem motivo', () => {
    expect(() =>
      validarAuditEvent(
        criarEvento({
          acao:
            AuditAction.CADASTRO_MPE_REJEITADO,
        }),
      ),
    ).toThrow(AuditEventInvalidoError);
  });

  it('deve aceitar rejeição com motivo', () => {
    expect(() =>
      validarAuditEvent(
        criarEvento({
          acao:
            AuditAction.CADASTRO_MPE_REJEITADO,
          motivo:
            'Documentação incompatível.',
        }),
      ),
    ).not.toThrow();
  });

  it('deve recusar bloqueio sem motivo', () => {
    expect(() =>
      validarAuditEvent(
        criarEvento({
          acao:
            AuditAction.EMPRESA_BLOQUEADA,
        }),
      ),
    ).toThrow(
      'Motivo é obrigatório para esta ação.',
    );
  });

  it('deve recusar requestId vazio', () => {
    expect(() =>
      validarAuditEvent(
        criarEvento({
          requestId: '   ',
        }),
      ),
    ).toThrow('requestId é obrigatório.');
  });

  it('deve recusar recursoId vazio', () => {
    expect(() =>
      validarAuditEvent(
        criarEvento({
          recursoId: '',
        }),
      ),
    ).toThrow('recursoId é obrigatório.');
  });
});