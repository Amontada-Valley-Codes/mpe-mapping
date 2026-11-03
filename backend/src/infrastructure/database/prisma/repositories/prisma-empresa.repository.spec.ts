import { StatusCadastro } from '../../../../domain/enums';
import { PrismaEmpresaRepository } from './prisma-empresa.repository';

describe('PrismaEmpresaRepository - listarCadastros', () => {
    const prisma = {
        empresa: {
            findMany: jest.fn(),
            count: jest.fn(),
            update: jest.fn(),
            updateMany: jest.fn(),
        },
    };

    const repository = new PrismaEmpresaRepository(prisma as never);

    beforeEach(() => {
        jest.clearAllMocks();

        prisma.empresa.findMany.mockResolvedValue([]);
        prisma.empresa.count.mockResolvedValue(0);

        prisma.$transaction.mockImplementation(
            async (queries: Promise<unknown>[]) => Promise.all(queries),
        );
    });

    it('deve listar cadastros paginados com filtros', async () => {
        prisma.empresa.count.mockResolvedValue(25);

        const resultado = await repository.listarCadastros({
            pagina: 2,
            limite: 10,
            status: StatusCadastro.EM_ANALISE,
            busca: '12345678000199',
        });

        expect(prisma.empresa.findMany).toHaveBeenCalledWith({
            skip: 10,
            take: 10,
            orderBy: {
                criadoEm: 'desc',
            },
            where: {
                statusCadastro: StatusCadastro.EM_ANALISE,
                OR: [
                    {
                        cnpj: {
                            contains: '12345678000199',
                        },
                    },
                    {
                        razaoSocial: {
                            contains: '12345678000199',
                            mode: 'insensitive',
                        },
                    },
                    {
                        nomeFantasia: {
                            contains: '12345678000199',
                            mode: 'insensitive',
                        },
                    },
                ],
            },
        });

        expect(prisma.empresa.count).toHaveBeenCalledWith({
            where: {
                statusCadastro: StatusCadastro.EM_ANALISE,
                OR: [
                    {
                        cnpj: {
                            contains: '12345678000199',
                        },
                    },
                    {
                        razaoSocial: {
                            contains: '12345678000199',
                            mode: 'insensitive',
                        },
                    },
                    {
                        nomeFantasia: {
                            contains: '12345678000199',
                            mode: 'insensitive',
                        },
                    },
                ],
            },
        });

        expect(resultado).toEqual({
            itens: [],
            pagina: 2,
            limite: 10,
            total: 25,
            totalPaginas: 3,
        });
    });

    it('deve normalizar valores de paginação inválidos', async () => {
        const resultado = await repository.listarCadastros({
            pagina: 0,
            limite: 500,
        });

        expect(prisma.empresa.findMany).toHaveBeenCalledWith({
            skip: 0,
            take: 100,
            orderBy: {
                criadoEm: 'desc',
            },
            where: {
                statusCadastro: undefined,
            },
        });

        expect(prisma.empresa.count).toHaveBeenCalledWith({
            where: {
                statusCadastro: undefined,
            },
        });

        expect(resultado).toEqual({
            itens: [],
            pagina: 1,
            limite: 100,
            total: 0,
            totalPaginas: 0,
        });
    });

    it('deve atualizar latitude e longitude da empresa', async () => {
        const empresa = {
            id: 'empresa-1',
            usuarioId: 'usuario-1',
            cnpj: '12345678000199',
            razaoSocial: 'Empresa Teste',
            nomeFantasia: null,
            situacaoCadastral: null,
            statusCadastro: StatusCadastro.EM_ANALISE,
            estadoAcesso: 'PENDENTE',
            limiteDiario: 0,
            cep: null,
            logradouro: null,
            numero: null,
            complemento: null,
            bairro: null,
            municipio: null,
            codigoMunicipio: null,
            uf: null,
            latitude: {
                toNumber: () => -3.494,
            },
            longitude: {
                toNumber: () => -39.578,
            },
            criadoEm: new Date(),
            atualizadoEm: new Date(),
            inativadoEm: null,
        };

        prisma.empresa.update = jest.fn().mockResolvedValue(empresa);

        await repository.atualizarLocalizacao(
            'empresa-1',
            -3.494,
            -39.578,
        );

        expect(prisma.empresa.update).toHaveBeenCalledWith({
            where: {
                id: 'empresa-1',
            },
            data: {
                latitude: -3.494,
                longitude: -39.578,
            },
        });
    });

    describe('transicionarStatus', () => {
        it('deve devolver true quando exatamente um cadastro mudou de estado', async () => {
            prisma.empresa.updateMany.mockResolvedValue({ count: 1 });

            await expect(
                repository.transicionarStatus({
                    id: 'empresa-1',
                    de: [StatusCadastro.EM_ANALISE],
                    para: StatusCadastro.APROVADO,
                }),
            ).resolves.toBe(true);

            expect(prisma.empresa.updateMany).toHaveBeenCalledWith({
                where: {
                    id: 'empresa-1',
                    statusCadastro: { in: [StatusCadastro.EM_ANALISE] },
                },
                data: { statusCadastro: StatusCadastro.APROVADO },
            });
        });

        it('deve devolver false quando outra decisão já alterou o estado', async () => {
            prisma.empresa.updateMany.mockResolvedValue({ count: 0 });

            await expect(
                repository.transicionarStatus({
                    id: 'empresa-1',
                    de: [StatusCadastro.EM_ANALISE],
                    para: StatusCadastro.APROVADO,
                }),
            ).resolves.toBe(false);
        });
    });
});
