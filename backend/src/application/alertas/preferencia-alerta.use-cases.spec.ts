import { describe, expect, it } from '@jest/globals';

import {
  EstadoAcesso,
  FrequenciaAlerta,
  StatusCadastro,
} from '../../domain/enums';
import { criarEmpresaParaAlertas } from '../../testing/builders/empresa-alertas.builder';
import { FakePreferenciaAlertaRepository } from '../../testing/fakes/fake-preferencia-alerta.repository';
import { FakeUnitOfWork } from '../../testing/fakes/fake-unit-of-work';
import { CadastroNaoEncontradoError } from '../empresas/errors/cadastro-nao-encontrado.error';
import { AcessoNaoLiberadoError } from './errors/acesso-nao-liberado.error';
import {
  AtualizarPreferenciaAlertaUseCase,
  ConsultarPreferenciaAlertaUseCase,
} from './preferencia-alerta.use-cases';

describe('preferências de alerta', () => {
  const AGORA = new Date('2026-10-28T13:00:00.000Z');

  function criarCenario(planoAtivo = true) {
    const unitOfWork = new FakeUnitOfWork();
    const preferencias = new FakePreferenciaAlertaRepository();

    return {
      unitOfWork,
      preferencias,
      consultar: new ConsultarPreferenciaAlertaUseCase(
        unitOfWork,
        preferencias,
      ),
      atualizar: new AtualizarPreferenciaAlertaUseCase(
        unitOfWork,
        preferencias,
        () => Promise.resolve(planoAtivo),
        () => AGORA,
      ),
    };
  }

  describe('ConsultarPreferenciaAlertaUseCase', () => {
    it('deve devolver o padrão (desligado, diária) quando não há preferência', async () => {
      const { unitOfWork, consultar } = criarCenario();
      await criarEmpresaParaAlertas(unitOfWork, { usuarioId: 'u1' });

      await expect(consultar.execute({ usuarioId: 'u1' })).resolves.toEqual({
        ativo: false,
        frequencia: FrequenciaAlerta.DIARIA,
        municipioConfigurado: true,
      });
    });

    it('deve devolver a preferência salva', async () => {
      const { unitOfWork, preferencias, consultar } = criarCenario();
      const empresa = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
      });

      await preferencias.salvar({
        empresaId: empresa.id,
        ativo: true,
        frequencia: FrequenciaAlerta.SEMANAL,
      });

      await expect(consultar.execute({ usuarioId: 'u1' })).resolves.toEqual({
        ativo: true,
        frequencia: FrequenciaAlerta.SEMANAL,
        municipioConfigurado: true,
      });
    });

    it('deve avisar quando a empresa não tem código de município', async () => {
      const { unitOfWork, consultar } = criarCenario();
      await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
        codigoMunicipio: null,
      });

      const resultado = await consultar.execute({ usuarioId: 'u1' });

      expect(resultado.municipioConfigurado).toBe(false);
    });

    it('deve consultar mesmo sem acesso liberado', async () => {
      const { unitOfWork, consultar } = criarCenario();
      await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
        statusCadastro: StatusCadastro.EM_ANALISE,
        estadoAcesso: EstadoAcesso.PENDENTE,
      });

      await expect(
        consultar.execute({ usuarioId: 'u1' }),
      ).resolves.toMatchObject({ ativo: false });
    });

    it('deve rejeitar usuário sem empresa', async () => {
      const { consultar } = criarCenario();

      await expect(
        consultar.execute({ usuarioId: 'sem-empresa' }),
      ).rejects.toBeInstanceOf(CadastroNaoEncontradoError);
    });

    it('não deve mostrar a preferência de outra empresa', async () => {
      const { unitOfWork, preferencias, consultar } = criarCenario();
      await criarEmpresaParaAlertas(unitOfWork, { usuarioId: 'u1' });
      const outra = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u2',
      });

      await preferencias.salvar({
        empresaId: outra.id,
        ativo: true,
        frequencia: FrequenciaAlerta.SEMANAL,
      });

      await expect(
        consultar.execute({ usuarioId: 'u1' }),
      ).resolves.toMatchObject({ ativo: false });
    });
  });

  describe('AtualizarPreferenciaAlertaUseCase', () => {
    it('deve ligar os alertas e marcar o corte das novidades no momento de ligar', async () => {
      const { unitOfWork, preferencias, atualizar } = criarCenario();
      const empresa = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
      });

      await expect(
        atualizar.execute({
          usuarioId: 'u1',
          ativo: true,
          frequencia: FrequenciaAlerta.SEMANAL,
        }),
      ).resolves.toEqual({
        ativo: true,
        frequencia: FrequenciaAlerta.SEMANAL,
        municipioConfigurado: true,
      });

      expect(await preferencias.buscarPorEmpresa(empresa.id)).toMatchObject({
        ativo: true,
        frequencia: FrequenciaAlerta.SEMANAL,
        ultimoResumoEm: AGORA,
      });
    });

    it('não deve mexer no corte ao só trocar a frequência com os alertas ligados', async () => {
      const { unitOfWork, preferencias, atualizar } = criarCenario();
      const empresa = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
      });
      const corteAnterior = new Date('2026-10-20T10:00:00.000Z');

      await preferencias.salvar({
        empresaId: empresa.id,
        ativo: true,
        frequencia: FrequenciaAlerta.DIARIA,
      });
      await preferencias.registrarResumoEm(empresa.id, corteAnterior);

      await atualizar.execute({
        usuarioId: 'u1',
        ativo: true,
        frequencia: FrequenciaAlerta.SEMANAL,
      });

      expect(
        (await preferencias.buscarPorEmpresa(empresa.id))?.ultimoResumoEm,
      ).toEqual(corteAnterior);
    });

    it('deve reiniciar o corte quando liga de novo depois de desligar', async () => {
      const { unitOfWork, preferencias, atualizar } = criarCenario();
      const empresa = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
      });

      await preferencias.salvar({
        empresaId: empresa.id,
        ativo: false,
        frequencia: FrequenciaAlerta.DIARIA,
      });
      await preferencias.registrarResumoEm(
        empresa.id,
        new Date('2026-09-01T10:00:00.000Z'),
      );

      await atualizar.execute({
        usuarioId: 'u1',
        ativo: true,
        frequencia: FrequenciaAlerta.DIARIA,
      });

      expect(
        (await preferencias.buscarPorEmpresa(empresa.id))?.ultimoResumoEm,
      ).toEqual(AGORA);
    });

    it('deve permitir desligar sem acesso liberado, sem marcar corte', async () => {
      const { unitOfWork, preferencias, atualizar } = criarCenario();
      const empresa = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
        estadoAcesso: EstadoAcesso.SUSPENSO,
      });

      await atualizar.execute({
        usuarioId: 'u1',
        ativo: false,
        frequencia: FrequenciaAlerta.DIARIA,
      });

      expect(await preferencias.buscarPorEmpresa(empresa.id)).toMatchObject({
        ativo: false,
        ultimoResumoEm: null,
      });
    });

    it.each([
      ['acesso pendente', { estadoAcesso: EstadoAcesso.PENDENTE }],
      ['acesso suspenso', { estadoAcesso: EstadoAcesso.SUSPENSO }],
      ['cadastro em análise', { statusCadastro: StatusCadastro.EM_ANALISE }],
      ['cadastro bloqueado', { statusCadastro: StatusCadastro.BLOQUEADO }],
    ])('deve recusar ligar com %s, sem gravar nada', async (_nome, opcoes) => {
      const { unitOfWork, preferencias, atualizar } = criarCenario();
      const empresa = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u1',
        ...opcoes,
      });

      await expect(
        atualizar.execute({
          usuarioId: 'u1',
          ativo: true,
          frequencia: FrequenciaAlerta.DIARIA,
        }),
      ).rejects.toBeInstanceOf(AcessoNaoLiberadoError);

      expect(await preferencias.buscarPorEmpresa(empresa.id)).toBeNull();
    });

    it('deve rejeitar usuário sem empresa', async () => {
      const { atualizar } = criarCenario();

      await expect(
        atualizar.execute({
          usuarioId: 'sem-empresa',
          ativo: true,
          frequencia: FrequenciaAlerta.DIARIA,
        }),
      ).rejects.toBeInstanceOf(CadastroNaoEncontradoError);
    });

    it('deve alterar só a preferência da empresa do usuário da sessão', async () => {
      const { unitOfWork, preferencias, atualizar } = criarCenario();
      await criarEmpresaParaAlertas(unitOfWork, { usuarioId: 'u1' });
      const outra = await criarEmpresaParaAlertas(unitOfWork, {
        usuarioId: 'u2',
      });

      await atualizar.execute({
        usuarioId: 'u1',
        ativo: true,
        frequencia: FrequenciaAlerta.DIARIA,
      });

      expect(await preferencias.buscarPorEmpresa(outra.id)).toBeNull();
    });
  });
});
