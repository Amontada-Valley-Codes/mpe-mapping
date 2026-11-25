import { describe, expect, it } from '@jest/globals';

import { EstadoAcesso } from '../../domain/enums';
import { criarEmpresaParaAlertas } from '../../testing/builders/empresa-alertas.builder';
import { FakeAcompanhadaRepository } from '../../testing/fakes/fake-acompanhada.repository';
import { FakeUnitOfWork } from '../../testing/fakes/fake-unit-of-work';
import { CadastroNaoEncontradoError } from '../empresas/errors/cadastro-nao-encontrado.error';
import {
  AcompanharOportunidadeUseCase,
  DeixarDeAcompanharOportunidadeUseCase,
  ListarAcompanhadasUseCase,
  MAX_ACOMPANHADAS_POR_EMPRESA,
} from './acompanhadas.use-cases';
import { AcessoNaoLiberadoError } from './errors/acesso-nao-liberado.error';
import { LimiteAcompanhadasError } from './errors/limite-acompanhadas.error';

describe('acompanhar oportunidades', () => {
  const NUMERO_A = '07954480000179-1-025006/2026';
  const NUMERO_B = '43008975000179-1-000015/2026';

  function criarCenario(limite?: number, planoAtivo = true) {
    const unitOfWork = new FakeUnitOfWork();
    const acompanhadas = new FakeAcompanhadaRepository();

    return {
      unitOfWork,
      acompanhadas,
      listar: new ListarAcompanhadasUseCase(unitOfWork, acompanhadas),
      acompanhar: new AcompanharOportunidadeUseCase(
        unitOfWork,
        acompanhadas,
        () => Promise.resolve(planoAtivo),
        limite,
      ),
      deixar: new DeixarDeAcompanharOportunidadeUseCase(
        unitOfWork,
        acompanhadas,
      ),
    };
  }

  it('deve usar 100 como limite padrão', () => {
    expect(MAX_ACOMPANHADAS_POR_EMPRESA).toBe(100);
  });

  describe('ListarAcompanhadasUseCase', () => {
    it('deve listar vazio quando a empresa não acompanha nada', async () => {
      const { unitOfWork, listar } = criarCenario();
      await criarEmpresaParaAlertas(unitOfWork, { usuarioId: 'u1' });

      await expect(listar.execute({ usuarioId: 'u1' })).resolves.toEqual({
        numerosControlePncp: [],
      });
    });

    it('deve listar só as acompanhadas pela empresa do usuário', async () => {
      const { unitOfWork, acompanhadas, listar } = criarCenario();
      const empresa = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
      });
      const outra = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u2',
      });

      await acompanhadas.adicionar(empresa.id, NUMERO_A);
      await acompanhadas.adicionar(outra.id, NUMERO_B);

      await expect(listar.execute({ usuarioId: 'u1' })).resolves.toEqual({
        numerosControlePncp: [NUMERO_A],
      });
    });

    it('deve rejeitar usuário sem empresa', async () => {
      const { listar } = criarCenario();

      await expect(
        listar.execute({ usuarioId: 'sem-empresa' }),
      ).rejects.toBeInstanceOf(CadastroNaoEncontradoError);
    });
  });

  describe('AcompanharOportunidadeUseCase', () => {
    it('deve acompanhar a oportunidade', async () => {
      const { unitOfWork, acompanhadas, acompanhar } = criarCenario();
      const empresa = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
      });

      await expect(
        acompanhar.execute({ usuarioId: 'u1', numeroControlePncp: NUMERO_A }),
      ).resolves.toEqual({ numeroControlePncp: NUMERO_A });

      expect(await acompanhadas.listarNumerosPorEmpresa(empresa.id)).toEqual([
        NUMERO_A,
      ]);
    });

    it('deve ser idempotente ao repetir a mesma oportunidade', async () => {
      const { unitOfWork, acompanhadas, acompanhar } = criarCenario();
      const empresa = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
      });

      await acompanhar.execute({
        usuarioId: 'u1',
        numeroControlePncp: NUMERO_A,
      });
      await acompanhar.execute({
        usuarioId: 'u1',
        numeroControlePncp: NUMERO_A,
      });

      expect(await acompanhadas.listarNumerosPorEmpresa(empresa.id)).toEqual([
        NUMERO_A,
      ]);
    });

    it('deve recusar acompanhar sem acesso liberado, sem gravar nada', async () => {
      const { unitOfWork, acompanhadas, acompanhar } = criarCenario();
      const empresa = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
        estadoAcesso: EstadoAcesso.SUSPENSO,
      });

      await expect(
        acompanhar.execute({ usuarioId: 'u1', numeroControlePncp: NUMERO_A }),
      ).rejects.toBeInstanceOf(AcessoNaoLiberadoError);

      expect(await acompanhadas.listarNumerosPorEmpresa(empresa.id)).toEqual(
        [],
      );
    });

    it('deve recusar uma nova oportunidade quando o limite foi atingido', async () => {
      const { unitOfWork, acompanhadas, acompanhar } = criarCenario(2);
      const empresa = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
      });

      await acompanhadas.adicionar(empresa.id, 'um');
      await acompanhadas.adicionar(empresa.id, 'dois');

      const erro = await acompanhar
        .execute({ usuarioId: 'u1', numeroControlePncp: NUMERO_A })
        .catch((e: unknown) => e);

      expect(erro).toBeInstanceOf(LimiteAcompanhadasError);
      expect((erro as LimiteAcompanhadasError).statusCode).toBe(409);
      expect(
        await acompanhadas.listarNumerosPorEmpresa(empresa.id),
      ).toHaveLength(2);
    });

    it('deve aceitar repetir uma já acompanhada mesmo no limite', async () => {
      const { unitOfWork, acompanhadas, acompanhar } = criarCenario(2);
      const empresa = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
      });

      await acompanhadas.adicionar(empresa.id, NUMERO_A);
      await acompanhadas.adicionar(empresa.id, NUMERO_B);

      await expect(
        acompanhar.execute({ usuarioId: 'u1', numeroControlePncp: NUMERO_A }),
      ).resolves.toEqual({ numeroControlePncp: NUMERO_A });
    });

    it('não deve contar contra o limite o que outra empresa acompanha', async () => {
      const { unitOfWork, acompanhadas, acompanhar } = criarCenario(1);
      await criarEmpresaParaAlertas(unitOfWork, { usuarioId: 'u1' });
      const outra = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u2',
      });

      await acompanhadas.adicionar(outra.id, NUMERO_B);

      await expect(
        acompanhar.execute({ usuarioId: 'u1', numeroControlePncp: NUMERO_A }),
      ).resolves.toEqual({ numeroControlePncp: NUMERO_A });
    });

    it('deve rejeitar usuário sem empresa', async () => {
      const { acompanhar } = criarCenario();

      await expect(
        acompanhar.execute({
          usuarioId: 'sem-empresa',
          numeroControlePncp: NUMERO_A,
        }),
      ).rejects.toBeInstanceOf(CadastroNaoEncontradoError);
    });
  });

  describe('DeixarDeAcompanharOportunidadeUseCase', () => {
    it('deve remover só a oportunidade pedida', async () => {
      const { unitOfWork, acompanhadas, deixar } = criarCenario();
      const empresa = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
      });

      await acompanhadas.adicionar(empresa.id, NUMERO_A);
      await acompanhadas.adicionar(empresa.id, NUMERO_B);

      await deixar.execute({ usuarioId: 'u1', numeroControlePncp: NUMERO_A });

      expect(await acompanhadas.listarNumerosPorEmpresa(empresa.id)).toEqual([
        NUMERO_B,
      ]);
    });

    it('deve aceitar remover o que não está na lista', async () => {
      const { unitOfWork, deixar } = criarCenario();
      await criarEmpresaParaAlertas(unitOfWork, { usuarioId: 'u1' });

      await expect(
        deixar.execute({ usuarioId: 'u1', numeroControlePncp: NUMERO_A }),
      ).resolves.toBeUndefined();
    });

    it('deve permitir remover mesmo com o acesso suspenso', async () => {
      const { unitOfWork, acompanhadas, deixar } = criarCenario();
      const empresa = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
        estadoAcesso: EstadoAcesso.SUSPENSO,
      });

      await acompanhadas.adicionar(empresa.id, NUMERO_A);

      await deixar.execute({ usuarioId: 'u1', numeroControlePncp: NUMERO_A });

      expect(await acompanhadas.listarNumerosPorEmpresa(empresa.id)).toEqual(
        [],
      );
    });

    it('não deve remover a acompanhada de outra empresa', async () => {
      const { unitOfWork, acompanhadas, deixar } = criarCenario();
      await criarEmpresaParaAlertas(unitOfWork, { usuarioId: 'u1' });
      const outra = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u2',
      });

      await acompanhadas.adicionar(outra.id, NUMERO_A);

      await deixar.execute({ usuarioId: 'u1', numeroControlePncp: NUMERO_A });

      expect(await acompanhadas.listarNumerosPorEmpresa(outra.id)).toEqual([
        NUMERO_A,
      ]);
    });

    it('deve rejeitar usuário sem empresa', async () => {
      const { deixar } = criarCenario();

      await expect(
        deixar.execute({
          usuarioId: 'sem-empresa',
          numeroControlePncp: NUMERO_A,
        }),
      ).rejects.toBeInstanceOf(CadastroNaoEncontradoError);
    });
  });
});
