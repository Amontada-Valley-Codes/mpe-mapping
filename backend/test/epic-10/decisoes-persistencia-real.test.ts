import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { AuditoriaRepository } from '../../src/domain/repositories/auditoria.repository';
import type { UnitOfWork } from '../../src/domain/repositories/unit-of-work';
import { AprovarCadastroService } from '../../src/application/auth/services/aprovar-cadastro.service';
import { BuscarDetalheCadastroService } from '../../src/application/auth/services/buscar-detalhe-cadastro.service';
import { ListarCadastrosService } from '../../src/application/auth/services/listar-cadastros.service';
import { NotificacoesCadastroService } from '../../src/application/auth/services/notificacoes-cadastro.service';
import { RejeitarCadastroService } from '../../src/application/auth/services/rejeitar-cadastro.service';
import { SolicitarCorrecaoCadastroService } from '../../src/application/auth/services/solicitar-correcao-cadastro.service';
import { TIPOS_DOCUMENTO_OBRIGATORIOS } from '../../src/domain/empresas/documentos-obrigatorios';
import {
  Perfil,
  StatusCadastro,
  StatusDocumento,
  StatusUsuario,
  TipoDocumento,
} from '../../src/domain/enums';
import { PrismaService } from '../../src/infrastructure/database/prisma/prisma.service';
import { PrismaUnitOfWork } from '../../src/infrastructure/database/prisma/prisma-unit-of-work';
import { FakeEmailSender } from '../../src/infrastructure/providers/fake-email-sender';

/**
 * Decisões do ADMIN contra PostgreSQL de verdade: transação, rollback,
 * restrições e concorrência. Só roda com um banco descartável LOCAL (mesmo
 * procedimento do ATL-0807; o schema precisa incluir a migration
 * 20261102120000_add_decisao_tipo_documento_e_notificacao_cadastro):
 *
 *   DATABASE_TEST_URL=postgresql://postgres:teste@127.0.0.1:5433/atlas_teste npm test -- decisoes-persistencia-real
 *
 * O teste apaga todos os dados do banco apontado; por isso recusa host não local.
 */
const DATABASE_TEST_URL = process.env.DATABASE_TEST_URL;
const descreverComBanco = DATABASE_TEST_URL ? describe : describe.skip;

let contador = 0;

descreverComBanco('Épico 10 — decisões com persistência real (PostgreSQL)', () => {
  let prisma: PrismaService;
  let unitOfWork: PrismaUnitOfWork;
  let email: FakeEmailSender;
  let geocode: jest.Mock<(input: unknown) => Promise<{ latitude: number; longitude: number }>>;
  let aprovar: AprovarCadastroService;
  let correcao: SolicitarCorrecaoCadastroService;
  let rejeicao: RejeitarCadastroService;

  beforeAll(async () => {
    const host = new URL(DATABASE_TEST_URL!).hostname;

    if (host !== '127.0.0.1' && host !== 'localhost') {
      throw new Error('DATABASE_TEST_URL deve apontar para um banco local descartável.');
    }

    process.env.DATABASE_URL = DATABASE_TEST_URL;

    prisma = new PrismaService();
    await prisma.$connect();
    unitOfWork = new PrismaUnitOfWork(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe('TRUNCATE "Usuario" CASCADE');

    email = new FakeEmailSender();
    geocode = jest.fn(async () => ({ latitude: -3.73, longitude: -38.52 }));

    const notificacoes = new NotificacoesCadastroService(unitOfWork, email);

    aprovar = new AprovarCadastroService(unitOfWork, { geocode }, notificacoes);
    correcao = new SolicitarCorrecaoCadastroService(unitOfWork, notificacoes);
    rejeicao = new RejeitarCadastroService(unitOfWork, notificacoes);
  });

  async function semear(
    statusCadastro: StatusCadastro = StatusCadastro.EM_ANALISE,
    statusDocumentos: StatusDocumento = StatusDocumento.LIDO,
  ) {
    return unitOfWork.executar(async (repos) => {
      contador += 1;

      const admin = await repos.usuarios.criar({
        nome: 'Admin',
        email: `admin${contador}@teste.local`,
        emailNormalizado: `admin${contador}@teste.local`,
        senhaHash: 'hash',
        perfil: Perfil.ADMIN,
        status: StatusUsuario.ATIVO,
      });

      const mpe = await repos.usuarios.criar({
        nome: 'Maria',
        email: `mpe${contador}@teste.local`,
        emailNormalizado: `mpe${contador}@teste.local`,
        senhaHash: 'hash',
        perfil: Perfil.MPE,
        status: StatusUsuario.PENDENTE,
      });

      const empresa = await repos.empresas.criar({
        usuarioId: mpe.id,
        cnpj: `${String(Date.now()).slice(-8)}${String(contador).padStart(6, '0')}`,
        razaoSocial: `Empresa ${contador}`,
        cep: '60000000',
        municipio: 'Fortaleza',
        uf: 'CE',
        statusCadastro,
      });

      for (const tipo of TIPOS_DOCUMENTO_OBRIGATORIOS) {
        const documento = await repos.documentos.criar({
          empresaId: empresa.id,
          tipo,
          storageKey: `privado/${contador}-${tipo}-${Date.now()}`,
          nomeOriginal: 'arquivo.pdf',
          mimeType: 'application/pdf',
          tamanhoBytes: 10,
          sha256: 'c'.repeat(64),
        });

        await repos.documentos.atualizarStatus(documento.id, statusDocumentos);
      }

      return { admin, mpe, empresa };
    });
  }

  const contar = async (tabela: string, empresaId: string): Promise<number> => {
    const linhas = await prisma.$queryRawUnsafe<{ n: bigint }[]>(
      `SELECT COUNT(*)::bigint AS n FROM "${tabela}" WHERE "${
        tabela === 'Auditoria' ? 'recursoId' : 'empresaId'
      }" = $1`,
      empresaId,
    );

    return Number(linhas[0].n);
  };

  it('aprova e grava estado, usuário, decisão, auditoria, localização e notificação', async () => {
    const { admin, mpe, empresa } = await semear();

    const resultado = await aprovar.executar({
      empresaId: empresa.id,
      adminId: admin.id,
      requestId: 'req-real-1',
    });

    expect(resultado).toMatchObject({ statusCadastro: StatusCadastro.APROVADO, jaAprovado: false });

    const depois = await unitOfWork.executar(async (repos) => ({
      empresa: await repos.empresas.buscarPorId(empresa.id),
      usuario: await repos.usuarios.buscarPorId(mpe.id),
      decisoes: await repos.decisoes.listarPorEmpresa(empresa.id),
      notificacoes: await repos.notificacoesCadastro.listarPorEmpresa(empresa.id),
    }));

    expect(depois.empresa).toMatchObject({
      statusCadastro: StatusCadastro.APROVADO,
      latitude: -3.73,
      longitude: -38.52,
    });
    expect(depois.usuario?.status).toBe(StatusUsuario.ATIVO);
    expect(depois.decisoes).toHaveLength(1);
    expect(depois.notificacoes[0].enviadoEm).toBeInstanceOf(Date);
    expect(await contar('Auditoria', empresa.id)).toBe(1);
    expect(email.enviados).toHaveLength(1);
  });

  it('duas aprovações simultâneas geram uma única decisão e uma única auditoria', async () => {
    const { admin, empresa } = await semear();

    const entrada = { empresaId: empresa.id, adminId: admin.id, requestId: 'req-corrida' };

    const resultados = await Promise.allSettled([
      aprovar.executar(entrada),
      aprovar.executar(entrada),
    ]);

    // Uma aprova; a outra ou vê "já aprovado" ou perde a corrida (409). Nunca duas decisões.
    expect(resultados.some((r) => r.status === 'fulfilled')).toBe(true);
    expect(await contar('DecisaoCadastro', empresa.id)).toBe(1);
    expect(await contar('Auditoria', empresa.id)).toBe(1);
    expect(await contar('NotificacaoCadastro', empresa.id)).toBe(1);
  });

  it('aprovar e rejeitar ao mesmo tempo: só uma decisão vence', async () => {
    const { admin, empresa } = await semear();

    await Promise.allSettled([
      aprovar.executar({ empresaId: empresa.id, adminId: admin.id, requestId: 'r1' }),
      rejeicao.executar({
        empresaId: empresa.id,
        adminId: admin.id,
        requestId: 'r2',
        motivo: 'Divergente.',
      }),
    ]);

    expect(await contar('DecisaoCadastro', empresa.id)).toBe(1);

    const final = await unitOfWork.executar((repos) => repos.empresas.buscarPorId(empresa.id));

    expect([StatusCadastro.APROVADO, StatusCadastro.REJEITADO]).toContain(final?.statusCadastro);
  });

  it('desfaz tudo quando a auditoria falha no meio da transação', async () => {
    const { admin, mpe, empresa } = await semear();

    const unitOfWorkComFalha: UnitOfWork = {
      executar: (operacao) =>
        unitOfWork.executar((repos) => {
          const auditorias: AuditoriaRepository = {
            registrar: () => Promise.reject(new Error('auditoria indisponível')),
            listar: (filtro) => repos.auditorias.listar(filtro),
          };

          return operacao({ ...repos, auditorias });
        }),
    };

    const comFalha = new AprovarCadastroService(
      unitOfWorkComFalha,
      { geocode },
      new NotificacoesCadastroService(unitOfWorkComFalha, email),
    );

    await expect(
      comFalha.executar({ empresaId: empresa.id, adminId: admin.id, requestId: 'req-falha' }),
    ).rejects.toThrow('auditoria indisponível');

    const depois = await unitOfWork.executar(async (repos) => ({
      empresa: await repos.empresas.buscarPorId(empresa.id),
      usuario: await repos.usuarios.buscarPorId(mpe.id),
    }));

    expect(depois.empresa?.statusCadastro).toBe(StatusCadastro.EM_ANALISE);
    expect(depois.usuario?.status).toBe(StatusUsuario.PENDENTE);
    expect(await contar('DecisaoCadastro', empresa.id)).toBe(0);
    expect(await contar('NotificacaoCadastro', empresa.id)).toBe(0);
    expect(geocode).not.toHaveBeenCalled();
    expect(email.enviados).toHaveLength(0);
  });

  it('mantém a aprovação gravada quando geocodificação e e-mail falham', async () => {
    const { admin, empresa } = await semear();
    geocode.mockRejectedValueOnce(new Error('Google fora'));
    jest.spyOn(email, 'enviar').mockRejectedValueOnce(new Error('e-mail fora'));

    const resultado = await aprovar.executar({
      empresaId: empresa.id,
      adminId: admin.id,
      requestId: 'req-externos',
    });

    expect(resultado.geolocalizacao).toBe('PENDENTE');

    const depois = await unitOfWork.executar(async (repos) => ({
      empresa: await repos.empresas.buscarPorId(empresa.id),
      notificacoes: await repos.notificacoesCadastro.listarPorEmpresa(empresa.id),
    }));

    expect(depois.empresa?.statusCadastro).toBe(StatusCadastro.APROVADO);
    expect(depois.empresa?.latitude).toBeNull();
    expect(depois.notificacoes[0]).toMatchObject({ enviadoEm: null, tentativas: 1 });

    // O job de reenvio entrega o que ficou pendente.
    const notificacoes = new NotificacoesCadastroService(unitOfWork, email);

    await expect(notificacoes.enviarPendentes()).resolves.toEqual({ enviadas: 1, falhas: 0 });
  });

  it('solicitar correção persiste o tipo de documento e aparece no histórico', async () => {
    const { admin, empresa } = await semear();

    await correcao.executar({
      empresaId: empresa.id,
      adminId: admin.id,
      requestId: 'req-corr',
      tipoDocumento: TipoDocumento.DOCUMENTO_SOCIO,
      motivo: 'Documento vencido.',
    });

    const detalhe = await new BuscarDetalheCadastroService(unitOfWork).executar({
      empresaId: empresa.id,
      adminId: admin.id,
      requestId: 'req-detalhe',
    });

    expect(detalhe.cabecalho.statusCadastro).toBe(StatusCadastro.CORRECAO_NECESSARIA);
    expect(detalhe.historicoCorrecoes).toEqual([
      expect.objectContaining({
        tipoDocumento: TipoDocumento.DOCUMENTO_SOCIO,
        motivo: 'Documento vencido.',
        estado: 'ABERTA',
      }),
    ]);
    expect(await contar('Auditoria', empresa.id)).toBe(2);
  });

  it('rejeitar mantém todos os documentos no banco', async () => {
    const { admin, empresa } = await semear();

    await rejeicao.executar({
      empresaId: empresa.id,
      adminId: admin.id,
      requestId: 'req-rej',
      motivo: 'Cadastro inconsistente.',
    });

    expect(await contar('Documento', empresa.id)).toBe(4);
  });

  it('transição condicional só acontece uma vez', async () => {
    const { empresa } = await semear();

    const pedido = {
      id: empresa.id,
      de: [StatusCadastro.EM_ANALISE] as const,
      para: StatusCadastro.APROVADO,
    };

    const primeira = await unitOfWork.executar((repos) => repos.empresas.transicionarStatus(pedido));
    const segunda = await unitOfWork.executar((repos) => repos.empresas.transicionarStatus(pedido));

    expect([primeira, segunda]).toEqual([true, false]);
  });

  it('a listagem paginada funciona dentro da transação do Unit of Work', async () => {
    await semear(StatusCadastro.EM_ANALISE);
    await semear(StatusCadastro.EM_ANALISE);
    await semear(StatusCadastro.APROVADO);

    const pagina = await new ListarCadastrosService(unitOfWork).executar({
      pagina: 1,
      limite: 1,
      status: StatusCadastro.EM_ANALISE,
    });

    expect(pagina).toMatchObject({ total: 2, totalPaginas: 2, limite: 1 });
    expect(pagina.itens).toHaveLength(1);
  });

  it('não aprova com documento não lido e nada é gravado', async () => {
    const { admin, empresa } = await semear(StatusCadastro.EM_ANALISE, StatusDocumento.ILEGIVEL);

    await expect(
      aprovar.executar({ empresaId: empresa.id, adminId: admin.id, requestId: 'req-doc' }),
    ).rejects.toMatchObject({ code: 'DOCUMENTOS_OBRIGATORIOS_PENDENTES' });

    expect(await contar('DecisaoCadastro', empresa.id)).toBe(0);
  });
});
