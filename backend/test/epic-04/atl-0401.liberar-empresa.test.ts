import 'reflect-metadata';

import { jest } from '@jest/globals';

import {
    EstadoAcesso,
    Perfil,
    StatusCadastro,
} from '../../src/domain/enums';

import { LiberarEmpresaService } from '../../src/application/auth/services/liberar-empresa.service';

import { ListarEmpresasService } from '../../src/application/auth/services/listar-empresas.service';

import { ListarCadastrosService } from '../../src/application/auth/services/listar-cadastros.service';

import { AdminController } from '../../src/presentation/admin/admin.controller';

import { RegistroNaoEncontradoError } from '../../src/domain/errors/persistence.errors';

import { FakeUnitOfWork } from '../../src/testing/fakes/fake-unit-of-work';

import { SuspenderEmpresaService } from '../../src/application/auth/services/suspender-empresa.service';

import { ConfigurarLimiteDiarioService } from '../../src/application/auth/services/configurar-limite-diario.service';

describe('ATL-0401 — Liberar empresa', () => {
    let service: LiberarEmpresaService;
    let unitOfWork: FakeUnitOfWork;

    const autorId = 'admin_01';
    const requestId = 'req_0401';

    beforeEach(() => {
        unitOfWork = new FakeUnitOfWork();
        service = new LiberarEmpresaService(unitOfWork);
    });

    describe('regra de negócio', () => {
        it('deve liberar uma empresa pendente', async () => {
            const empresa = await unitOfWork.empresas.criar({
                usuarioId: 'usr_01',
                cnpj: '12345678000199',
                razaoSocial: 'Empresa Teste LTDA',
            });

            expect(empresa.estadoAcesso).toBe(EstadoAcesso.PENDENTE);

            const resultado = await service.executar(
                empresa.cnpj,
                autorId,
                requestId,
            );

            expect(resultado.estadoAcesso).toBe(EstadoAcesso.LIBERADO);
        });

        it('deve buscar a empresa pelo CNPJ', async () => {
            const empresa = await unitOfWork.empresas.criar({
                usuarioId: 'usr_01',
                cnpj: '12345678000199',
                razaoSocial: 'Empresa Teste LTDA',
            });

            const resultado = await service.executar(
                empresa.cnpj,
                autorId,
                requestId,
            );

            expect(resultado.cnpj).toBe(empresa.cnpj);
            expect(resultado.id).toBe(empresa.id);
        });

        it('deve lançar erro quando a empresa não existe', async () => {
            await expect(
                service.executar(
                    '99999999000199',
                    autorId,
                    requestId,
                ),
            ).rejects.toBeInstanceOf(RegistroNaoEncontradoError);
        });

        it('não deve alterar uma empresa que já está liberada', async () => {
            const empresa = await unitOfWork.empresas.criar({
                usuarioId: 'usr_01',
                cnpj: '12345678000199',
                razaoSocial: 'Empresa Teste LTDA',
            });

            empresa.estadoAcesso = EstadoAcesso.LIBERADO;

            const atualizadoEmAntes = empresa.atualizadoEm;

            const resultado = await service.executar(
                empresa.cnpj,
                autorId,
                requestId,
            );

            expect(resultado.estadoAcesso).toBe(EstadoAcesso.LIBERADO);
            expect(resultado.atualizadoEm).toBe(atualizadoEmAntes);
        });

        it('não deve alterar o status do cadastro ao liberar a empresa', async () => {
            const empresa = await unitOfWork.empresas.criar({
                usuarioId: 'usr_01',
                cnpj: '12345678000199',
                razaoSocial: 'Empresa Teste LTDA',
            });

            const statusAntes = empresa.statusCadastro;

            const resultado = await service.executar(
                empresa.cnpj,
                autorId,
                requestId,
            );

            expect(resultado.statusCadastro).toBe(statusAntes);
            expect(resultado.statusCadastro).toBe(
                StatusCadastro.DOCUMENTOS_PENDENTES,
            );
        });

        it('deve registrar auditoria ao liberar a empresa', async () => {
            const empresa = await unitOfWork.empresas.criar({
                usuarioId: 'usr_01',
                cnpj: '12345678000199',
                razaoSocial: 'Empresa Teste LTDA',
            });

            await service.executar(
                empresa.cnpj,
                autorId,
                requestId,
            );

            expect(unitOfWork.auditorias.auditorias).toHaveLength(1);

            const auditoria = unitOfWork.auditorias.auditorias[0];

            expect(auditoria.autorId).toBe(autorId);
            expect(auditoria.acao).toBe('LIBERAR_EMPRESA');
            expect(auditoria.entidade).toBe('Empresa');
            expect(auditoria.entidadeId).toBe(empresa.id);
            expect(auditoria.requestId).toBe(requestId);

            expect(auditoria.dadosAntes).toEqual({
                estadoAcesso: EstadoAcesso.PENDENTE,
            });

            expect(auditoria.dadosDepois).toEqual({
                estadoAcesso: EstadoAcesso.LIBERADO,
            });
        });

        it('não deve registrar auditoria quando a empresa já está liberada', async () => {
            const empresa = await unitOfWork.empresas.criar({
                usuarioId: 'usr_01',
                cnpj: '12345678000199',
                razaoSocial: 'Empresa Teste LTDA',
            });

            empresa.estadoAcesso = EstadoAcesso.LIBERADO;

            await service.executar(
                empresa.cnpj,
                autorId,
                requestId,
            );

            expect(unitOfWork.auditorias.auditorias).toHaveLength(0);
        });
    });

    describe('controller', () => {
        let controller: AdminController;

        let serviceMock: {
            executar: jest.MockedFunction<
                LiberarEmpresaService['executar']
            >;
        };

        let suspenderServiceMock: {
            executar: jest.MockedFunction<
                SuspenderEmpresaService['executar']
            >;
        };

        let listarEmpresasServiceMock: {
            executar: jest.MockedFunction<
                ListarEmpresasService['executar']
            >;
        };

        let listarCadastrosServiceMock: {
            executar: jest.MockedFunction<
                ListarCadastrosService['executar']
            >;
        };

        let configurarLimiteDiarioServiceMock: {
            executar: jest.MockedFunction<
                ConfigurarLimiteDiarioService['executar']
            >;
        };

        beforeEach(() => {
            serviceMock = {
                executar: jest.fn(),
            };

            suspenderServiceMock = {
                executar: jest.fn(),
            };

            listarEmpresasServiceMock = {
                executar: jest.fn(),
            };

            listarCadastrosServiceMock = {
                executar: jest.fn(),
            };

            configurarLimiteDiarioServiceMock = {
                executar: jest.fn(),
            };

            controller = new AdminController(
                serviceMock as unknown as LiberarEmpresaService,
                suspenderServiceMock as unknown as SuspenderEmpresaService,
                listarEmpresasServiceMock as unknown as ListarEmpresasService,
                configurarLimiteDiarioServiceMock as unknown as ConfigurarLimiteDiarioService,
                listarCadastrosServiceMock as unknown as ListarCadastrosService,
            );
        });

        it('deve liberar a empresa através do endpoint', async () => {
            const empresa = await unitOfWork.empresas.criar({
                usuarioId: 'usr_01',
                cnpj: '12345678000199',
                razaoSocial: 'Empresa Teste LTDA',
            });

            empresa.estadoAcesso = EstadoAcesso.LIBERADO;

            serviceMock.executar.mockResolvedValue(empresa);

            const request = {
                id: requestId,
                user: {
                    id: autorId,
                    perfil: Perfil.ADMIN,
                },
            } as any;

            const resultado = await controller.liberarEmpresa(
                '12345678000199',
                request,
            );

            expect(serviceMock.executar).toHaveBeenCalledWith(
                '12345678000199',
                autorId,
                requestId,
            );

            expect(resultado).toEqual(empresa);
        });

        it('deve propagar o erro quando a empresa não existe', async () => {
            serviceMock.executar.mockRejectedValue(
                new RegistroNaoEncontradoError(
                    'Empresa não encontrada.',
                ),
            );

            const request = {
                id: requestId,
                user: {
                    id: autorId,
                    perfil: Perfil.ADMIN,
                },
            } as any;

            await expect(
                controller.liberarEmpresa(
                    '99999999000199',
                    request,
                ),
            ).rejects.toBeInstanceOf(RegistroNaoEncontradoError);
        });
    });
});