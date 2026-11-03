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

import { ConfigurarLimiteDiarioService } from '../../src/application/auth/services/configurar-limite-diario.service';

import { ListarCadastrosService } from '../../src/application/auth/services/listar-cadastros.service';

import { AdminController } from '../../src/presentation/admin/admin.controller';

import { AuthGuard } from '../../src/infrastructure/auth/guards/auth.guard';

import { RolesGuard } from '../../src/infrastructure/auth/guards/roles.guard';

import { ROLES_KEY } from '../../src/infrastructure/auth/decorators/roles.decorator';

import { RegistroNaoEncontradoError } from '../../src/domain/errors/persistence.errors';

import { FakeUnitOfWork } from '../../src/testing/fakes/fake-unit-of-work';

describe('ATL-0402 — Suspender empresa', () => {
  let service: SuspenderEmpresaService;
  let unitOfWork: FakeUnitOfWork;

  const autorId = 'admin_01';
  const requestId = 'req_0402';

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

      const resultado = await service.executar(
        empresa.cnpj,
        autorId,
        requestId,
      );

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

      const resultado = await service.executar(
        empresa.cnpj,
        autorId,
        requestId,
      );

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

      const resultado = await service.executar(
        empresa.cnpj,
        autorId,
        requestId,
      );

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

      const resultado = await service.executar(
        empresa.cnpj,
        autorId,
        requestId,
      );

      expect(resultado.statusCadastro).toBe(
        statusAntes,
      );

      expect(resultado.statusCadastro).toBe(
        StatusCadastro.DOCUMENTOS_PENDENTES,
      );
    });

    it('deve registrar auditoria ao suspender a empresa', async () => {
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

      expect(
        unitOfWork.auditorias.auditorias,
      ).toHaveLength(1);

      const auditoria =
        unitOfWork.auditorias.auditorias[0];

      expect(auditoria.autorId).toBe(autorId);
      expect(auditoria.acao).toBe(
        'SUSPENDER_EMPRESA',
      );
      expect(auditoria.entidade).toBe('Empresa');
      expect(auditoria.entidadeId).toBe(empresa.id);
      expect(auditoria.requestId).toBe(requestId);

      expect(auditoria.dadosAntes).toEqual({
        estadoAcesso: EstadoAcesso.LIBERADO,
      });

      expect(auditoria.dadosDepois).toEqual({
        estadoAcesso: EstadoAcesso.SUSPENSO,
      });
    });

    it('não deve registrar auditoria quando a empresa já está suspensa', async () => {
      const empresa = await unitOfWork.empresas.criar({
        usuarioId: 'usr_01',
        cnpj: '12345678000199',
        razaoSocial: 'Empresa Teste LTDA',
      });

      empresa.estadoAcesso = EstadoAcesso.SUSPENSO;

      await service.executar(
        empresa.cnpj,
        autorId,
        requestId,
      );

      expect(
        unitOfWork.auditorias.auditorias,
      ).toHaveLength(0);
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

    let configurarLimiteDiarioServiceMock: {
      executar: jest.MockedFunction<
        ConfigurarLimiteDiarioService['executar']
      >;
    };

    let listarCadastrosServiceMock: {
      executar: jest.MockedFunction<
        ListarCadastrosService['executar']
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

      configurarLimiteDiarioServiceMock = {
        executar: jest.fn(),
      };

      listarCadastrosServiceMock = {
        executar: jest.fn(),
      };

      controller = new AdminController(
        liberarServiceMock as unknown as LiberarEmpresaService,
        suspenderServiceMock as unknown as SuspenderEmpresaService,
        listarEmpresasServiceMock as unknown as ListarEmpresasService,
        configurarLimiteDiarioServiceMock as unknown as ConfigurarLimiteDiarioService,
        listarCadastrosServiceMock as unknown as ListarCadastrosService,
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

      const request = {
        id: requestId,
        user: {
          id: autorId,
          perfil: Perfil.ADMIN,
        },
      } as any;

      const resultado =
        await controller.suspenderEmpresa(
          '12345678000199',
          request,
        );

      expect(
        suspenderServiceMock.executar,
      ).toHaveBeenCalledWith(
        '12345678000199',
        autorId,
        requestId,
      );

      expect(resultado).toEqual(empresa);
    });

    it('deve propagar o erro quando a empresa não existe', async () => {
      suspenderServiceMock.executar.mockRejectedValue(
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
        controller.suspenderEmpresa(
          '99999999000199',
          request,
        ),
      ).rejects.toBeInstanceOf(
        RegistroNaoEncontradoError,
      );
    });
  });

  describe('autorização do endpoint', () => {
    const reflector = new Reflector();

    it('deve exigir AuthGuard e RolesGuard', () => {
      const guards =
        reflector.getAllAndOverride<Function[]>(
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
      const roles =
        reflector.getAllAndOverride<Perfil[]>(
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