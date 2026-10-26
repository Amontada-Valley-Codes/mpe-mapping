import { afterEach, describe, expect, it, jest } from '@jest/globals';
import type { FastifyReply, FastifyRequest } from 'fastify';

import type {
  IniciarCadastroMpeOutput,
  IniciarCadastroMpeUseCase,
} from '../../application/empresas/iniciar-cadastro-mpe.use-case';
import { StatusCadastro } from '../../domain/enums';
import { MpeCadastroController } from './mpe-cadastro.controller';

describe('MpeCadastroController', () => {
  const corpo = {
    responsavelNome: 'Maria da Silva',
    email: 'responsavel@empresa.com.br',
    senha: 'senha-forte-123',
    cnpj: '11222333000181',
  };

  const resultado: IniciarCadastroMpeOutput = {
    empresaId: 'empresa-1',
    statusCadastro: StatusCadastro.RASCUNHO,
    proximaEtapa: 'CONFIRMAR_DADOS',
    sessao: {
      accessToken: 'access-token-cadastro',
      refreshToken: 'refresh-token-cadastro',
    },
  };

  const estadoOriginal = {
    NODE_ENV: process.env.NODE_ENV,
    COOKIE_SAME_SITE: process.env.COOKIE_SAME_SITE,
  };

  afterEach(() => {
    process.env.NODE_ENV = estadoOriginal.NODE_ENV;

    if (estadoOriginal.COOKIE_SAME_SITE === undefined) {
      delete process.env.COOKIE_SAME_SITE;
    } else {
      process.env.COOKIE_SAME_SITE = estadoOriginal.COOKIE_SAME_SITE;
    }
  });

  function criarCenario() {
    const useCase = {
      execute: jest
        .fn<IniciarCadastroMpeUseCase['execute']>()
        .mockResolvedValue(resultado),
    } as unknown as IniciarCadastroMpeUseCase;

    const reply = {
      setCookie: jest.fn(),
    } as unknown as FastifyReply;

    return {
      useCase,
      reply,
      controller: new MpeCadastroController(useCase),
    };
  }

  const request = { id: 'request-1' } as FastifyRequest;

  it('deve iniciar o cadastro e devolver o resultado dentro de data', async () => {
    const { controller, useCase, reply } = criarCenario();

    await expect(
      controller.iniciarCadastro(corpo, request, reply),
    ).resolves.toEqual({
      data: {
        empresaId: 'empresa-1',
        statusCadastro: StatusCadastro.RASCUNHO,
        proximaEtapa: 'CONFIRMAR_DADOS',
      },
    });

    expect(useCase.execute).toHaveBeenCalledWith({
      ...corpo,
      requestId: 'request-1',
    });
  });

  it('não deve devolver tokens no corpo da resposta', async () => {
    const { controller, reply } = criarCenario();

    const resposta = await controller.iniciarCadastro(corpo, request, reply);

    expect(JSON.stringify(resposta)).not.toContain('token');
    expect(resposta.data).not.toHaveProperty('sessao');
  });

  it('deve gravar a sessão em cookies HttpOnly', async () => {
    process.env.NODE_ENV = 'test';
    delete process.env.COOKIE_SAME_SITE;

    const { controller, reply } = criarCenario();

    await controller.iniciarCadastro(corpo, request, reply);

    const opcoes = {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/',
    } as const;

    expect(reply.setCookie).toHaveBeenCalledWith(
      'access_token',
      'access-token-cadastro',
      opcoes,
    );
    expect(reply.setCookie).toHaveBeenCalledWith(
      'refresh_token',
      'refresh-token-cadastro',
      opcoes,
    );
  });

  it('deve usar cookies seguros em produção', async () => {
    process.env.NODE_ENV = 'production';
    process.env.COOKIE_SAME_SITE = 'none';

    const { controller, reply } = criarCenario();

    await controller.iniciarCadastro(corpo, request, reply);

    expect(reply.setCookie).toHaveBeenCalledWith(
      'access_token',
      'access-token-cadastro',
      expect.objectContaining({ secure: true, sameSite: 'none' }),
    );
  });
});
