import 'reflect-metadata';

import { jest } from '@jest/globals';

import { Reflector } from '@nestjs/core';

import {
    EstadoAcesso,
    Perfil,
    StatusCadastro,
} from '../../src/domain/enums';

import { SuspenderEmpresaService } from '../../src/application/auth/services/suspender-empresa.service';
import { ListarEmpresasService } from '../../src/application/auth/services/listar-empresas.service';

import { LiberarEmpresaService } from '../../src/application/auth/services/liberar-empresa.service';

import { AdminController } from '../../src/presentation/admin/admin.controller';

import { AuthGuard } from '../../src/infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../src/infrastructure/auth/guards/roles.guard';

import { ROLES_KEY } from '../../src/infrastructure/auth/decorators/roles.decorator';

import { RegistroNaoEncontradoError } from '../../src/domain/errors/persistence.errors';

import { FakeUnitOfWork } from '../../src/testing/fakes/fake-unit-of-work';

describe('ATL-0402 — Suspender empresa', () => {
    let service: SuspenderEmpresaService;
    let unitOfWork: FakeUnitOfWork;

    beforeEach(() => {
        unitOfWork = new FakeUnitOfWork();
        service = new SuspenderEmpresaService(unitOfWork);
    });

    describe('regra de negócio', () => {
        it('deve suspender uma empresa liberada', async () => {
            const empresa = await unitOfWork.empresas.criar({
                usuarioId: 'usr_01',
                cnpj: '12345678000199',
                razaoSocial: 'Empresa Teste LTDA',
            });

            empresa.estadoAcesso = EstadoAcesso.LIBERADO;

            expect(empresa.estadoAcesso).toBe(
                EstadoAcesso.LIBERADO,
            );

            const resultado = await service.executar(empresa.cnpj);

            expect(resultado.estadoAcesso).toBe(
                EstadoAcesso.SUSPENSO,
            );
        });

        it('deve suspender uma empresa pendente', async () => {
            const empresa = await unitOfWork.empresas.criar({
                usuarioId: 'usr_01',
                cnpj: '12345678000199',
                razaoSocial: 'Empresa Teste LTDA',
            });

            expect(empresa.estadoAcesso).toBe(
                EstadoAcesso.PENDENTE,
            );

            const resultado = await service.executar(empresa.cnpj);

            expect(resultado.estadoAcesso).toBe(
                EstadoAcesso.SUSPENSO,
            );
        });

        it('deve buscar a empresa pelo CNPJ', async () => {
            const empresa = await unitOfWork.empresas.criar({
                usuarioId: 'usr_01',
                cnpj: '12345678000199',
                razaoSocial: 'Empresa Teste LTDA',
            });

            const resultado = await service.executar(empresa.cnpj);

            expect(resultado.cnpj).toBe(empresa.cnpj);
            expect(resultado.id).toBe(empresa.id);
        });

        it('deve lançar erro quando a empresa não existe', async () => {
            await expect(
                service.executar('99999999000199'),
            ).rejects.toBeInstanceOf(
                RegistroNaoEncontradoError,
            );
        });

        it('não deve alterar uma empresa que já está suspensa', async () => {
            const empresa = await unitOfWork.empresas.criar({
                usuarioId: 'usr_01',
                cnpj: '12345678000199',
                razaoSocial: 'Empresa Teste LTDA',
            });

            empresa.estadoAcesso = EstadoAcesso.SUSPENSO;

            const atualizadoEmAntes = empresa.atualizadoEm;

            const resultado = await service.executar(empresa.cnpj);

            expect(resultado.estadoAcesso).toBe(
                EstadoAcesso.SUSPENSO,
            );

            expect(resultado.atualizadoEm).toBe(
                atualizadoEmAntes,
            );
        });

        it('não deve alterar o status do cadastro ao suspender a empresa', async () => {
            const empresa = await unitOfWork.empresas.criar({
                usuarioId: 'usr_01',
                cnpj: '12345678000199',
                razaoSocial: 'Empresa Teste LTDA',
            });

            const statusAntes = empresa.statusCadastro;

            const resultado = await service.executar(empresa.cnpj);

            expect(resultado.statusCadastro).toBe(statusAntes);

            expect(resultado.statusCadastro).toBe(
                StatusCadastro.DOCUMENTOS_PENDENTES,
            );
        });
    });

    describe('controller', () => {
        let controller: AdminController;

        let liberarServiceMock: {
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

        beforeEach(() => {
            liberarServiceMock = {
                executar: jest.fn(),
            };

            suspenderServiceMock = {
                executar: jest.fn(),
            };

            listarEmpresasServiceMock = {
                executar: jest.fn(),
            };

            controller = new AdminController(
                liberarServiceMock as unknown as LiberarEmpresaService,
                suspenderServiceMock as unknown as SuspenderEmpresaService,
                listarEmpresasServiceMock as unknown as ListarEmpresasService,
            );
        });

        it('deve suspender a empresa através do endpoint', async () => {
            const empresa = await unitOfWork.empresas.criar({
                usuarioId: 'usr_01',
                cnpj: '12345678000199',
                razaoSocial: 'Empresa Teste LTDA',
            });

            empresa.estadoAcesso = EstadoAcesso.SUSPENSO;

            suspenderServiceMock.executar.mockResolvedValue(
                empresa,
            );

            const resultado = await controller.suspenderEmpresa(
                '12345678000199',
            );

            expect(
                suspenderServiceMock.executar,
            ).toHaveBeenCalledWith('12345678000199');

            expect(resultado).toEqual(empresa);
        });

        it('deve propagar o erro quando a empresa não existe', async () => {
            suspenderServiceMock.executar.mockRejectedValue(
                new RegistroNaoEncontradoError(
                    'Empresa não encontrada.',
                ),
            );

            await expect(
                controller.suspenderEmpresa('99999999000199'),
            ).rejects.toBeInstanceOf(
                RegistroNaoEncontradoError,
            );
        });
    });

    describe('autorização do endpoint', () => {
        const reflector = new Reflector();

        it('deve exigir AuthGuard e RolesGuard', () => {
            const guards = reflector.getAllAndOverride<Function[]>(
                '__guards__',
                [
                    AdminController,
                    AdminController.prototype.suspenderEmpresa,
                ],
            );

            expect(guards).toEqual([
                AuthGuard,
                RolesGuard,
            ]);
        });

        it('deve permitir somente o perfil ADMIN', () => {
            const roles = reflector.getAllAndOverride<Perfil[]>(
                ROLES_KEY,
                [
                    AdminController,
                    AdminController.prototype.suspenderEmpresa,
                ],
            );

            expect(roles).toEqual([Perfil.ADMIN]);
        });
    });
});