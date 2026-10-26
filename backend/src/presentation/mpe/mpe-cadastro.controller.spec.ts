import { describe, expect, it, jest } from '@jest/globals';
import type { FastifyRequest } from 'fastify';

import type {
  IniciarCadastroMpeOutput,
  IniciarCadastroMpeUseCase,
} from '../../application/empresas/iniciar-cadastro-mpe.use-case';
import { StatusCadastro } from '../../domain/enums';
import { MpeCadastroController } from './mpe-cadastro.controller';

describe('MpeCadastroController', () => {
  it('deve iniciar o cadastro e devolver o resultado dentro de data', async () => {
    const resultado: IniciarCadastroMpeOutput = {
      empresaId: 'empresa-1',
      statusCadastro: StatusCadastro.RASCUNHO,
      proximaEtapa: 'CONFIRMAR_DADOS',
    };

    const useCase = {
      execute: jest
        .fn<IniciarCadastroMpeUseCase['execute']>()
        .mockResolvedValue(resultado),
    } as unknown as IniciarCadastroMpeUseCase;

    const controller = new MpeCadastroController(useCase);

    const corpo = {
      responsavelNome: 'Maria da Silva',
      email: 'responsavel@empresa.com.br',
      senha: 'senha-forte-123',
      cnpj: '11222333000181',
    };

    await expect(
      controller.iniciarCadastro(corpo, { id: 'request-1' } as FastifyRequest),
    ).resolves.toEqual({ data: resultado });

    expect(useCase.execute).toHaveBeenCalledWith({
      ...corpo,
      requestId: 'request-1',
    });
  });
});
