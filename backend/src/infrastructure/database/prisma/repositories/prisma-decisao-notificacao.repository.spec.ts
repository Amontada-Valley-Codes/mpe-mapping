import {
  StatusCadastro,
  TipoDecisaoCadastro,
  TipoDocumento,
} from '../../../../domain/enums';
import { PrismaDecisaoCadastroRepository } from './prisma-decisao-cadastro.repository';
import { PrismaNotificacaoCadastroRepository } from './prisma-notificacao-cadastro.repository';

describe('PrismaDecisaoCadastroRepository', () => {
  const prisma = {
    decisaoCadastro: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
  };
  const repository = new PrismaDecisaoCadastroRepository(prisma as never);

  beforeEach(() => jest.clearAllMocks());

  it('grava a decisão com tipo de documento e motivo', async () => {
    const criadoEm = new Date();
    prisma.decisaoCadastro.create.mockResolvedValue({
      id: 'd1',
      empresaId: 'e1',
      autorId: 'a1',
      tipo: 'SOLICITAR_CORRECAO',
      statusAnterior: 'EM_ANALISE',
      statusNovo: 'CORRECAO_NECESSARIA',
      motivo: 'Borrado.',
      tipoDocumento: 'CARTAO_CNPJ',
      requestId: 'r',
      criadoEm,
    });

    const decisao = await repository.criar({
      empresaId: 'e1',
      autorId: 'a1',
      tipo: TipoDecisaoCadastro.SOLICITAR_CORRECAO,
      statusAnterior: StatusCadastro.EM_ANALISE,
      statusNovo: StatusCadastro.CORRECAO_NECESSARIA,
      motivo: 'Borrado.',
      tipoDocumento: TipoDocumento.CARTAO_CNPJ,
      requestId: 'r',
    });

    expect(prisma.decisaoCadastro.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tipoDocumento: 'CARTAO_CNPJ',
        motivo: 'Borrado.',
      }),
    });
    expect(decisao).toMatchObject({
      id: 'd1',
      tipoDocumento: TipoDocumento.CARTAO_CNPJ,
      criadoEm,
    });
  });

  it('lista da mais recente para a mais antiga', async () => {
    prisma.decisaoCadastro.findMany.mockResolvedValue([]);

    await repository.listarPorEmpresa('e1');

    expect(prisma.decisaoCadastro.findMany).toHaveBeenCalledWith({
      where: { empresaId: 'e1' },
      orderBy: { criadoEm: 'desc' },
    });
  });
});

describe('PrismaNotificacaoCadastroRepository', () => {
  const prisma = {
    notificacaoCadastro: {
      create: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
  };
  const repository = new PrismaNotificacaoCadastroRepository(prisma as never);

  beforeEach(() => jest.clearAllMocks());

  it('busca só as não enviadas com tentativas restantes, da mais antiga para a mais nova', async () => {
    prisma.notificacaoCadastro.findMany.mockResolvedValue([]);

    await repository.listarPendentes(5, 20);

    expect(prisma.notificacaoCadastro.findMany).toHaveBeenCalledWith({
      where: { enviadoEm: null, tentativas: { lt: 5 } },
      orderBy: { criadoEm: 'asc' },
      take: 20,
    });
  });

  it('registra a falha somando tentativa e guardando só o código curto', async () => {
    await repository.registrarFalha('n1', 'TIMEOUT');

    expect(prisma.notificacaoCadastro.update).toHaveBeenCalledWith({
      where: { id: 'n1' },
      data: { tentativas: { increment: 1 }, ultimoErro: 'TIMEOUT' },
    });
  });

  it('marca como enviada limpando o último erro', async () => {
    const quando = new Date();

    await repository.marcarEnviada('n1', quando);

    expect(prisma.notificacaoCadastro.update).toHaveBeenCalledWith({
      where: { id: 'n1' },
      data: { enviadoEm: quando, ultimoErro: null },
    });
  });
});
