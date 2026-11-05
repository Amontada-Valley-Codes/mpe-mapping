import { describe, expect, it } from '@jest/globals';

import { ERRO_ENVIO_ALERTA_MAX } from '../../domain/repositories/envio-alerta.repository';
import { FakeAcompanhadaRepository } from './fake-acompanhada.repository';
import { FakeEnvioAlertaRepository } from './fake-envio-alerta.repository';
import { FakePreferenciaAlertaRepository } from './fake-preferencia-alerta.repository';

describe('FakePreferenciaAlertaRepository', () => {
  it('deve criar e depois atualizar a mesma preferência', async () => {
    const repositorio = new FakePreferenciaAlertaRepository();

    const criada = await repositorio.salvar({
      empresaId: 'e1',
      ativo: true,
      frequencia: 'DIARIA',
    });
    const atualizada = await repositorio.salvar({
      empresaId: 'e1',
      ativo: false,
      frequencia: 'SEMANAL',
    });

    expect(atualizada.id).toBe(criada.id);
    expect(atualizada).toMatchObject({ ativo: false, frequencia: 'SEMANAL' });
    expect(repositorio.preferencias).toHaveLength(1);
  });

  it('não deve apagar ultimoResumoEm ao salvar de novo', async () => {
    const repositorio = new FakePreferenciaAlertaRepository();
    const em = new Date('2026-10-28T09:00:00Z');

    await repositorio.salvar({
      empresaId: 'e1',
      ativo: true,
      frequencia: 'DIARIA',
    });
    await repositorio.registrarResumoEm('e1', em);
    await repositorio.salvar({
      empresaId: 'e1',
      ativo: true,
      frequencia: 'SEMANAL',
    });

    expect((await repositorio.buscarPorEmpresa('e1'))?.ultimoResumoEm).toEqual(
      em,
    );
  });

  it('deve listar só preferências ativas que têm contato', async () => {
    const repositorio = new FakePreferenciaAlertaRepository();
    const contato = {
      nome: 'Maria',
      email: 'maria@empresa.com.br',
      codigoMunicipio: '2300754',
    };

    await repositorio.salvar({
      empresaId: 'e1',
      ativo: true,
      frequencia: 'DIARIA',
    });
    await repositorio.salvar({
      empresaId: 'e2',
      ativo: false,
      frequencia: 'DIARIA',
    });
    await repositorio.salvar({
      empresaId: 'e3',
      ativo: true,
      frequencia: 'DIARIA',
    });
    repositorio.definirContato('e1', contato);
    repositorio.definirContato('e2', contato);

    const destinatarios = await repositorio.listarDestinatarios();

    expect(destinatarios.map((d) => d.empresaId)).toEqual(['e1']);
    expect(destinatarios[0]).toMatchObject({
      ...contato,
      frequencia: 'DIARIA',
      ultimoResumoEm: null,
    });
  });

  it('deve falhar ao registrar resumo de empresa sem preferência', async () => {
    await expect(
      new FakePreferenciaAlertaRepository().registrarResumoEm('e1', new Date()),
    ).rejects.toThrow('Preferência de alerta não encontrada.');
  });
});

describe('FakeAcompanhadaRepository', () => {
  it('deve ser idempotente ao adicionar a mesma oportunidade', async () => {
    const repositorio = new FakeAcompanhadaRepository();

    const primeira = await repositorio.adicionar('e1', 'A');
    const segunda = await repositorio.adicionar('e1', 'A');

    expect(segunda.id).toBe(primeira.id);
    expect(repositorio.acompanhadas).toHaveLength(1);
  });

  it('deve separar as acompanhadas por empresa', async () => {
    const repositorio = new FakeAcompanhadaRepository();

    await repositorio.adicionar('e1', 'A');
    await repositorio.adicionar('e2', 'A');

    expect(await repositorio.listarNumerosPorEmpresa('e1')).toEqual(['A']);
    expect(
      (await repositorio.listarPorEmpresas(['e1', 'e2']))
        .map((a) => a.empresaId)
        .sort(),
    ).toEqual(['e1', 'e2']);
  });

  it('deve remover sem erro, inclusive o que não existe', async () => {
    const repositorio = new FakeAcompanhadaRepository();

    await repositorio.adicionar('e1', 'A');
    await repositorio.remover('e1', 'A');
    await repositorio.remover('e1', 'A');

    expect(await repositorio.listarNumerosPorEmpresa('e1')).toEqual([]);
  });
});

describe('FakeEnvioAlertaRepository', () => {
  const item = { tipo: 'PRAZO_3_DIAS', chave: 'PRAZO_3_DIAS:A' } as const;

  it('deve considerar enviada apenas a chave com status ENVIADO', async () => {
    const repositorio = new FakeEnvioAlertaRepository();

    await repositorio.registrarFalha('e1', [item], 'erro');
    expect(await repositorio.chavesJaEnviadas('e1', [item.chave])).toEqual(
      new Set(),
    );

    await repositorio.registrarEnvios('e1', [item]);
    expect(await repositorio.chavesJaEnviadas('e1', [item.chave])).toEqual(
      new Set([item.chave]),
    );
  });

  it('deve contar as tentativas até o envio dar certo', async () => {
    const repositorio = new FakeEnvioAlertaRepository();

    await repositorio.registrarFalha('e1', [item], 'erro 1');
    await repositorio.registrarFalha('e1', [item], 'erro 2');
    await repositorio.registrarEnvios('e1', [item]);

    expect(repositorio.envios).toHaveLength(1);
    expect(repositorio.envios[0]).toMatchObject({
      status: 'ENVIADO',
      tentativas: 3,
      erro: null,
    });
  });

  it('não deve alterar nem rebaixar uma chave já enviada', async () => {
    const repositorio = new FakeEnvioAlertaRepository();

    await repositorio.registrarEnvios('e1', [item]);
    await repositorio.registrarEnvios('e1', [item]);
    await repositorio.registrarFalha('e1', [item], 'erro tardio');

    expect(repositorio.envios).toHaveLength(1);
    expect(repositorio.envios[0]).toMatchObject({
      status: 'ENVIADO',
      tentativas: 1,
      erro: null,
    });
  });

  it('deve manter a mesma chave separada por empresa', async () => {
    const repositorio = new FakeEnvioAlertaRepository();

    await repositorio.registrarEnvios('e1', [item]);

    expect(await repositorio.chavesJaEnviadas('e2', [item.chave])).toEqual(
      new Set(),
    );
  });

  it('deve cortar o erro no tamanho da coluna', async () => {
    const repositorio = new FakeEnvioAlertaRepository();

    await repositorio.registrarFalha(
      'e1',
      [item],
      'x'.repeat(ERRO_ENVIO_ALERTA_MAX + 10),
    );

    expect(repositorio.envios[0].erro).toHaveLength(ERRO_ENVIO_ALERTA_MAX);
  });
});
