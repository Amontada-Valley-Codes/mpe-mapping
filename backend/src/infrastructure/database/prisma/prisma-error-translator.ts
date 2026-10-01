import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';

import {
  RegistroDuplicadoError,
  RegistroNaoEncontradoError,
  RelacionamentoInvalidoError,
} from '../../../domain/errors/persistence.errors';

export function traduzirErroPrisma(
  error: unknown,
): never {
  if (
    error instanceof
    PrismaClientKnownRequestError
  ) {
    switch (error.code) {
      case 'P2002':
        throw new RegistroDuplicadoError();

      case 'P2025':
        throw new RegistroNaoEncontradoError();

      case 'P2003':
        throw new RelacionamentoInvalidoError();
    }
  }

  throw error;
}

export async function executarComTratamentoPrisma<T>(
  operacao: () => Promise<T>,
): Promise<T> {
  try {
    return await operacao();
  } catch (error) {
    traduzirErroPrisma(error);
  }
}