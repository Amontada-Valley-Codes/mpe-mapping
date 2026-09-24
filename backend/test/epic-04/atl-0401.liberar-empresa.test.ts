import 'reflect-metadata';

import { jest } from '@jest/globals';

import { Reflector } from '@nestjs/core';

import {
    EstadoAcesso,
    Perfil,
    StatusCadastro,
} from '../../src/domain/enums';

import { LiberarEmpresaService } from '../../src/application/auth/services/liberar-empresa.service';
import { ListarEmpresasService } from '../../src/application/auth/services/listar-empresas.service';

import { AdminController } from '../../src/presentation/admin/admin.controller';

import { AuthGuard } from '../../src/infrastructure/auth/guards/auth.guard';
import { RolesGuard } from '../../src/infrastructure/auth/guards/roles.guard';

import { ROLES_KEY } from '../../src/infrastructure/auth/decorators/roles.decorator';

import { RegistroNaoEncontradoError } from '../../src/domain/errors/persistence.errors';

import { FakeUnitOfWork } from '../../src/testing/fakes/fake-unit-of-work';
import { SuspenderEmpresaService } from '../../src/application/auth/services/suspender-empresa.service';

describe('ATL-0401 — Liberar empresa', () => {
    let service: LiberarEmpresaService;
    let unitOfWork: FakeUnitOfWork;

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

            const resultado = await service.executar(empresa.cnpj);

            expect(resultado.estadoAcesso).toBe(EstadoAcesso.LIBERADO);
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

            const resultado = await service.executar(empresa.cnpj);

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

            const resultado = await service.executar(empresa.cnpj);

            expect(resultado.statusCadastro).toBe(statusAntes);
            expect(resultado.statusCadastro).toBe(
                StatusCadastro.DOCUMENTOS_PENDENTES,
            );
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

            controller = new AdminController(
                serviceMock as unknown as LiberarEmpresaService,
                suspenderServiceMock as unknown as SuspenderEmpresaService,
                listarEmpresasServiceMock as unknown as ListarEmpresasService,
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

            const resultado = await controller.liberarEmpresa(
                '12345678000199',
            );

            expect(serviceMock.executar).toHaveBeenCalledWith(
                '12345678000199',
            );

            expect(resultado).toEqual(empresa);
        });

        it('deve propagar o erro quando a empresa não existe', async () => {
            serviceMock.executar.mockRejectedValue(
                new RegistroNaoEncontradoError(
                    'Empresa não encontrada.',
                ),
            );

            await expect(
                controller.liberarEmpresa('99999999000199'),
            ).rejects.toBeInstanceOf(RegistroNaoEncontradoError);
        });
    });
});