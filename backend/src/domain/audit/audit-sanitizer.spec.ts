import {
  describe,
  expect,
  it,
} from '@jest/globals';

import {
  sanitizarAuditPayload,
} from './audit-sanitizer';

describe('sanitizarAuditPayload', () => {
  it('deve manter dados permitidos', () => {
    const resultado =
      sanitizarAuditPayload({
        statusAnterior: 'EM_ANALISE',
        statusNovo: 'APROVADO',
        quantidade: 10,
      });

    expect(resultado).toEqual({
      statusAnterior: 'EM_ANALISE',
      statusNovo: 'APROVADO',
      quantidade: 10,
    });
  });

  it('deve remover campos sensíveis', () => {
    const resultado =
      sanitizarAuditPayload({
        nome: 'Usuário Teste',

        senha: 'segredo',
        senhaHash: 'hash',
        token: 'token',
        refreshTokenHash: 'hash',

        cpf: '12345678900',

        storageKey:
          'documentos/arquivo.pdf',

        urlAssinada:
          'https://storage.exemplo/arquivo',

        ocrBruto:
          'conteúdo extraído',

        apiKey: 'secret',

        DATABASE_URL:
          'postgresql://usuario:senha@host/db',

        providerResponse: {
          documento: 'conteúdo bruto',
        },
      });

    expect(resultado).toEqual({
      nome: 'Usuário Teste',
    });
  });

  it('deve remover campos sensíveis em objetos aninhados', () => {
    const resultado =
      sanitizarAuditPayload({
        empresa: {
          id: 'empresa-1',

          socio: {
            nome: 'Pessoa Teste',
            cpf: '12345678900',
          },

          documento: {
            id: 'documento-1',
            storageKey:
              'privado/documento.pdf',
          },
        },
      });

    expect(resultado).toEqual({
      empresa: {
        id: 'empresa-1',

        socio: {
          nome: 'Pessoa Teste',
        },

        documento: {
          id: 'documento-1',
        },
      },
    });
  });

  it('deve sanitizar objetos dentro de arrays', () => {
    const resultado =
      sanitizarAuditPayload({
        usuarios: [
          {
            id: 'usuario-1',
            token: 'segredo',
          },
          {
            id: 'usuario-2',
            senhaHash: 'hash',
          },
        ],
      });

    expect(resultado).toEqual({
      usuarios: [
        {
          id: 'usuario-1',
        },
        {
          id: 'usuario-2',
        },
      ],
    });
  });

  it('deve reconhecer variações de nome dos campos proibidos', () => {
    const resultado =
      sanitizarAuditPayload({
        senha_hash: 'hash',
        refresh_token_hash: 'hash',
        storage_key: 'arquivo',
        database_url: 'url',
        campoPermitido: 'ok',
      });

    expect(resultado).toEqual({
      campoPermitido: 'ok',
    });
  });

  it('deve retornar null quando payload não existir', () => {
    expect(
      sanitizarAuditPayload(undefined),
    ).toBeNull();

    expect(
      sanitizarAuditPayload(null),
    ).toBeNull();
  });
});