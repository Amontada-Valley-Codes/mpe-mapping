import { describe, expect, it, jest } from '@jest/globals';

jest.mock('../prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

import { PrismaPreferenciaAlertaRepository } from './prisma-preferencia-alerta.repository';

function mockAsync<T>(valor: T) {
  return jest.fn<(args: unknown) => Promise<T>>().mockResolvedValue(valor);
}

describe('PrismaPreferenciaAlertaRepository', () => {
  const registro = {
    id: 'pref-1',
    empresaId: 'empresa-1',
    ativo: true,
    frequencia: 'SEMANAL',
    ultimoResumoEm: null,
    criadoEm: new Date('2026-10-01T10:00:00Z'),
    atualizadoEm: new Date('2026-10-02T10:00:00Z'),
  };

  function criarRepositorio(delegate: Record<string, unknown>) {
    return new PrismaPreferenciaAlertaRepository({
      preferenciaAlerta: delegate,
    } as never);
  }

  it('deve buscar a preferência da empresa', async () => {
    const findUnique = mockAsync(registro);
    const repositorio = criarRepositorio({ findUnique });

    await expect(repositorio.buscarPorEmpresa('empresa-1')).resolves.toEqual(
      registro,
    );

    expect(findUnique).toHaveBeenCalledWith({
      where: { empresaId: 'empresa-1' },
    });
  });

  it('deve devolver null quando a empresa não tem preferência', async () => {
    const repositorio = criarRepositorio({
      findUnique: mockAsync(null),
    });

    await expect(repositorio.buscarPorEmpresa('empresa-1')).resolves.toBeNull();
  });

  it('deve salvar por upsert sem mexer em ultimoResumoEm', async () => {
    const upsert = mockAsync(registro);
    const repositorio = criarRepositorio({ upsert });

    await repositorio.salvar({
      empresaId: 'empresa-1',
      ativo: true,
      frequencia: 'SEMANAL',
    });

    expect(upsert).toHaveBeenCalledWith({
      where: { empresaId: 'empresa-1' },
      create: { empresaId: 'empresa-1', ativo: true, frequencia: 'SEMANAL' },
      update: { ativo: true, frequencia: 'SEMANAL' },
    });
  });

  it('deve listar só destinatários ativos, aprovados, liberados, com usuário ativo e plano Empresa', async () => {
    const findMany = mockAsync([
      {
        empresaId: 'empresa-1',
        frequencia: 'SEMANAL',
        ultimoResumoEm: new Date('2026-10-20T10:00:00Z'),
        empresa: {
          codigoMunicipio: '2300754',
          usuario: { nome: 'Maria da Silva', email: 'maria@empresa.com.br' },
        },
      },
    ]);
    const repositorio = criarRepositorio({ findMany });

    await expect(repositorio.listarDestinatarios()).resolves.toEqual([
      {
        empresaId: 'empresa-1',
        nome: 'Maria da Silva',
        email: 'maria@empresa.com.br',
        codigoMunicipio: '2300754',
        frequencia: 'SEMANAL',
        ultimoResumoEm: new Date('2026-10-20T10:00:00Z'),
      },
    ]);

    const [args] = findMany.mock.calls[0] as [{ where: unknown }];

    expect(args.where).toEqual({
      ativo: true,
      empresa: {
        statusCadastro: 'APROVADO',
        estadoAcesso: 'LIBERADO',
        inativadoEm: null,
        usuario: {
          status: 'ATIVO',
          inativadoEm: null,
          assinaturas: { some: { planoCodigo: 'EMPRESA', status: 'ATIVA' } },
        },
      },
    });
  });

  it('deve registrar o momento do último resumo', async () => {
    const update = mockAsync(registro);
    const repositorio = criarRepositorio({ update });
    const em = new Date('2026-10-28T09:00:00Z');

    await repositorio.registrarResumoEm('empresa-1', em);

    expect(update).toHaveBeenCalledWith({
      where: { empresaId: 'empresa-1' },
      data: { ultimoResumoEm: em },
    });
  });
});
