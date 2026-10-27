export enum AuditAction {
  GESTOR_CRIADO = 'GESTOR_CRIADO',
  GESTOR_ALTERADO = 'GESTOR_ALTERADO',
  GESTOR_BLOQUEADO = 'GESTOR_BLOQUEADO',

  CADASTRO_MPE_INICIADO = 'CADASTRO_MPE_INICIADO',
  CADASTRO_MPE_CONFIRMADO = 'CADASTRO_MPE_CONFIRMADO',
  CADASTRO_MPE_APROVADO ='CADASTRO_MPE_APROVADO',
  CADASTRO_MPE_REJEITADO = 'CADASTRO_MPE_REJEITADO',
  CORRECAO_SOLICITADA = 'CORRECAO_SOLICITADA',

  DOCUMENTO_VISUALIZADO = 'DOCUMENTO_VISUALIZADO',
  URL_DOCUMENTO_EMITIDA = 'URL_DOCUMENTO_EMITIDA',

  EMPRESA_BLOQUEADA = 'EMPRESA_BLOQUEADA',
  EMPRESA_REATIVADA = 'EMPRESA_REATIVADA',

  DADOS_EXPORTADOS = 'DADOS_EXPORTADOS',

  RETENCAO_EXECUTADA = 'RETENCAO_EXECUTADA',
  EXCLUSAO_EXECUTADA = 'EXCLUSAO_EXECUTADA',
}

export enum AuditResource {
  USUARIO = 'Usuario',
  EMPRESA = 'Empresa',
  DOCUMENTO = 'Documento',
  RELATORIO = 'Relatorio',
}

export type AuditPayload =
  Record<string, unknown>;

export type AuditEvent = {
  autorId: string | null;

  acao: AuditAction;

  recurso: AuditResource;
  recursoId: string;

  requestId: string;

  motivo?: string | null;

  antes?: AuditPayload | null;
  depois?: AuditPayload | null;
  metadados?: AuditPayload | null;
};