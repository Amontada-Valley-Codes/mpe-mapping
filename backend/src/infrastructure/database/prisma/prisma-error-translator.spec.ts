import {
  describe,
  expect,
  it,
} from '@jest/globals';

import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';

import {
  RegistroDuplicadoError,
  RegistroNaoEncontradoError,
  RelacionamentoInvalidoError,
} from '../../../domain/errors/persistence.errors';

import {
  executarComTratamentoPrisma,
} from './prisma-error-translator';

function criarErroPrisma(
  code: string,
  message = 'Mensagem interna sensível do banco',
) {
  return new PrismaClientKnownRequestError(
    message,
    {
      code,
      clientVersion: '7.10.0',
    },
  );
}

describe('PrismaErrorTranslator', () => {
  it('deve traduzir P2002 para RegistroDuplicadoError', async () => {
    await expect(
      executarComTratamentoPrisma(async () => {
        throw criarErroPrisma('P2002');
      }),
    ).rejects.toBeInstanceOf(
      RegistroDuplicadoError,
    );
  });

  it('não deve expor mensagem interna do Prisma no P2002', async () => {
    await expect(
      executarComTratamentoPrisma(async () => {
        throw criarErroPrisma(
          'P2002',
          'duplicate key value violates unique constraint usuario_email_key',
        );
      }),
    ).rejects.toThrow(
      'Já existe um registro com os dados informados.',
    );
  });

  it('deve traduzir P2025 para RegistroNaoEncontradoError', async () => {
    await expect(
      executarComTratamentoPrisma(async () => {
        throw criarErroPrisma('P2025');
      }),
    ).rejects.toBeInstanceOf(
      RegistroNaoEncontradoError,
    );
  });

  it('deve traduzir P2003 para RelacionamentoInvalidoError', async () => {
    await expect(
      executarComTratamentoPrisma(async () => {
        throw criarErroPrisma('P2003');
      }),
    ).rejects.toBeInstanceOf(
      RelacionamentoInvalidoError,
    );
  });

  it('deve propagar erros desconhecidos', async () => {
    const erro = new Error(
      'erro desconhecido',
    );

    await expect(
      executarComTratamentoPrisma(async () => {
        throw erro;
      }),
    ).rejects.toBe(erro);
  });
});