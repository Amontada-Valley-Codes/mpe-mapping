import { describe, expect, it, jest } from '@jest/globals';
import { ForbiddenException } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';

import {
  AcompanharOportunidadeUseCase,
  DeixarDeAcompanharOportunidadeUseCase,
  ListarAcompanhadasUseCase,
} from '../../application/alertas/acompanhadas.use-cases';
import {
  AtualizarPreferenciaAlertaUseCase,
  ConsultarPreferenciaAlertaUseCase,
} from '../../application/alertas/preferencia-alerta.use-cases';
import { FrequenciaAlerta, Perfil } from '../../domain/enums';
import { AlertasController } from './alertas.controller';

describe('AlertasController', () => {
  const NUMERO = '07954480000179-1-025006/2026';

  const preferencia = {
    ativo: true,
    frequencia: FrequenciaAlerta.SEMANAL,
    municipioConfigurado: true,
  };

  function criarCenario() {
    const consultar = {
      execute: jest
        .fn<ConsultarPreferenciaAlertaUseCase['execute']>()
        .mockResolvedValue(preferencia),
    };
    const atualizar = {
      execute: jest
        .fn<AtualizarPreferenciaAlertaUseCase['execute']>()
        .mockResolvedValue(preferencia),
    };
    const listar = {
      execute: jest
        .fn<ListarAcompanhadasUseCase['execute']>()
        .mockResolvedValue({ numerosControlePncp: [NUMERO] }),
    };
    const acompanhar = {
      execute: jest
        .fn<AcompanharOportunidadeUseCase['execute']>()
        .mockResolvedValue({ numeroControlePncp: NUMERO }),
    };
    const deixar = {
      execute: jest
        .fn<DeixarDeAcompanharOportunidadeUseCase['execute']>()
        .mockResolvedValue(undefined),
    };

    const controller = new AlertasController(
      consultar as unknown as ConsultarPreferenciaAlertaUseCase,
      atualizar as unknown as AtualizarPreferenciaAlertaUseCase,
      listar as unknown as ListarAcompanhadasUseCase,
      acompanhar as unknown as AcompanharOportunidadeUseCase,
      deixar as unknown as DeixarDeAcompanharOportunidadeUseCase,
    );

    return { controller, consultar, atualizar, listar, acompanhar, deixar };
  }

  const requisicao = (perfil: string = Perfil.MPE) =>
    ({
      id: 'request-1',
      user: { id: 'usuario-1', perfil },
    }) as unknown as FastifyRequest;

  it('deve consultar a preferência do usuário da sessão', async () => {
    const { controller, consultar } = criarCenario();

    await expect(controller.consultar(requisicao())).resolves.toEqual({
      data: preferencia,
    });

    expect(consultar.execute).toHaveBeenCalledWith({ usuarioId: 'usuario-1' });
  });

  it('deve atualizar a preferência com os dados do corpo', async () => {
    const { controller, atualizar } = criarCenario();

    await expect(
      controller.atualizar(
        { ativo: true, frequencia: FrequenciaAlerta.SEMANAL },
        requisicao(),
      ),
    ).resolves.toEqual({ data: preferencia });

    expect(atualizar.execute).toHaveBeenCalledWith({
      usuarioId: 'usuario-1',
      ativo: true,
      frequencia: FrequenciaAlerta.SEMANAL,
    });
  });

  it('deve listar as acompanhadas', async () => {
    const { controller, listar } = criarCenario();

    await expect(controller.listar(requisicao())).resolves.toEqual({
      data: { numerosControlePncp: [NUMERO] },
    });

    expect(listar.execute).toHaveBeenCalledWith({ usuarioId: 'usuario-1' });
  });

  it('deve acompanhar a oportunidade informada no corpo', async () => {
    const { controller, acompanhar } = criarCenario();

    await expect(
      controller.acompanhar({ numeroControlePncp: NUMERO }, requisicao()),
    ).resolves.toEqual({ data: { numeroControlePncp: NUMERO } });

    expect(acompanhar.execute).toHaveBeenCalledWith({
      usuarioId: 'usuario-1',
      numeroControlePncp: NUMERO,
    });
  });

  it('deve deixar de acompanhar a oportunidade informada na query, sem corpo na resposta', async () => {
    const { controller, deixar } = criarCenario();

    await expect(
      controller.deixarDeAcompanharOportunidade(
        { numeroControlePncp: NUMERO },
        requisicao(),
      ),
    ).resolves.toBeUndefined();

    expect(deixar.execute).toHaveBeenCalledWith({
      usuarioId: 'usuario-1',
      numeroControlePncp: NUMERO,
    });
  });

  describe.each([Perfil.ADMIN, Perfil.GESTOR])('perfil %s', (perfil) => {
    const acoes: Array<[string, (c: AlertasController) => Promise<unknown>]> = [
      ['consultar', (c) => c.consultar(requisicao(perfil))],
      [
        'atualizar',
        (c) =>
          c.atualizar(
            { ativo: true, frequencia: FrequenciaAlerta.DIARIA },
            requisicao(perfil),
          ),
      ],
      ['listar', (c) => c.listar(requisicao(perfil))],
      [
        'acompanhar',
        (c) => c.acompanhar({ numeroControlePncp: NUMERO }, requisicao(perfil)),
      ],
      [
        'deixar de acompanhar',
        (c) =>
          c.deixarDeAcompanharOportunidade(
            { numeroControlePncp: NUMERO },
            requisicao(perfil),
          ),
      ],
    ];

    it.each(acoes)('deve recusar %s', async (_nome, acao) => {
      const cenario = criarCenario();

      await expect(acao(cenario.controller)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      for (const useCase of [
        cenario.consultar,
        cenario.atualizar,
        cenario.listar,
        cenario.acompanhar,
        cenario.deixar,
      ]) {
        expect(useCase.execute).not.toHaveBeenCalled();
      }
    });
  });
});
