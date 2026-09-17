import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { jest } from '@jest/globals';
import {
  Perfil,
  StatusCadastro,
  StatusDocumento,
  StatusUsuario,
  TipoDocumento,
} from '../../src/domain/enums';
import type { EmpresaEntity } from '../../src/domain/entities/empresa.entity';
import type { DocumentoEntity } from '../../src/domain/entities/documento.entity';
import { OwnershipGuard } from '../../src/infrastructure/auth/guards/ownership.guard';
import { RolesGuard } from '../../src/infrastructure/auth/guards/roles.guard';
import { EmpresaOwnershipReader } from '../../src/infrastructure/auth/ownership/empresa-ownership-reader';
import { DocumentoOwnershipReader } from '../../src/infrastructure/auth/ownership/documento-ownership-reader';
import { FakeUnitOfWork } from '../../src/testing/fakes/fake-unit-of-work';

describe('ATL-0312 — Cross Access / Ownership', () => {
  const usuarioMpeA = {
    id: 'usuario-mpe-a',
    perfil: Perfil.MPE,
    status: StatusUsuario.ATIVO,
  };

  const usuarioMpeB = {
    id: 'usuario-mpe-b',
    perfil: Perfil.MPE,
    status: StatusUsuario.ATIVO,
  };

  const usuarioAdmin = {
    id: 'usuario-admin',
    perfil: Perfil.ADMIN,
    status: StatusUsuario.ATIVO,
  };

  const usuarioGestor = {
    id: 'usuario-gestor',
    perfil: Perfil.GESTOR,
    status: StatusUsuario.ATIVO,
  };

  const empresaA = {
    id: 'empresa-a',
    usuarioId: usuarioMpeA.id,
  } as EmpresaEntity;

  const empresaB = {
    id: 'empresa-b',
    usuarioId: usuarioMpeB.id,
  } as EmpresaEntity;

  const documentoA = {
    id: 'documento-a',
    empresaId: empresaA.id,
    tipo: TipoDocumento.CARTAO_CNPJ,
  } as DocumentoEntity;

  const documentoB = {
    id: 'documento-b',
    empresaId: empresaB.id,
    tipo: TipoDocumento.CARTAO_CNPJ,
  } as DocumentoEntity;

  const criarContexto = (
    usuario:
      | typeof usuarioMpeA
      | typeof usuarioAdmin
      | typeof usuarioGestor
      | undefined,
    id?: string,
  ) => {
    return {
      getHandler: () => ({}),
      getClass: () => ({}),

      switchToHttp: () => ({
        getRequest: () => ({
          user: usuario,
          params: id ? { id } : {},
        }),
      }),
    } as any;
  };

  let unitOfWork: FakeUnitOfWork;
  let reflector: Reflector;
  let ownershipGuard: OwnershipGuard;

  beforeEach(() => {
    unitOfWork = new FakeUnitOfWork();

    unitOfWork.empresas.empresas.push(empresaA, empresaB);

    unitOfWork.documentos.documentos.push(documentoA, documentoB);

    reflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as Reflector;

    const empresaOwnershipReader = new EmpresaOwnershipReader(unitOfWork);

    const documentoOwnershipReader = new DocumentoOwnershipReader(unitOfWork);

    ownershipGuard = new OwnershipGuard(
      reflector,
      empresaOwnershipReader,
      documentoOwnershipReader,
      unitOfWork,
    );
  });

  describe('Ownership — Empresa', () => {
    beforeEach(() => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue('empresa');
    });

    it('permite MPE acessar a própria empresa', async () => {
      const context = criarContexto(usuarioMpeA, empresaA.id);

      await expect(ownershipGuard.canActivate(context)).resolves.toBe(true);
    });

    it('nega MPE A acessar empresa B', async () => {
      const context = criarContexto(usuarioMpeA, empresaB.id);

      await expect(ownershipGuard.canActivate(context)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('nega MPE B acessar empresa A', async () => {
      const context = criarContexto(usuarioMpeB, empresaA.id);

      await expect(ownershipGuard.canActivate(context)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('permite ADMIN acessar empresa de outro usuário', async () => {
      const context = criarContexto(usuarioAdmin, empresaB.id);

      await expect(ownershipGuard.canActivate(context)).resolves.toBe(true);
    });

    it('permite GESTOR acessar empresa de outro usuário', async () => {
      const context = criarContexto(usuarioGestor, empresaA.id);

      await expect(ownershipGuard.canActivate(context)).resolves.toBe(true);
    });

    it('nega acesso quando o recurso não existe', async () => {
      const context = criarContexto(usuarioMpeA, 'empresa-inexistente');

      await expect(ownershipGuard.canActivate(context)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('nega acesso quando o parâmetro id não é informado', async () => {
      const context = criarContexto(usuarioMpeA);

      await expect(ownershipGuard.canActivate(context)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('nega acesso quando não existe usuário autenticado', async () => {
      const context = criarContexto(undefined, empresaA.id);

      await expect(ownershipGuard.canActivate(context)).resolves.toBe(false);
    });

    it('não altera a empresa quando MPE tenta acessar empresa de outro usuário', async () => {
      const empresaAntes = {
        ...empresaB,
      };

      const context = criarContexto(usuarioMpeA, empresaB.id);

      await expect(ownershipGuard.canActivate(context)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(
        unitOfWork.empresas.empresas.find(
          (empresa) => empresa.id === empresaB.id,
        ),
      ).toEqual(empresaAntes);
    });
  });

  describe('Ownership — Documento', () => {
    beforeEach(() => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue('documento');
    });

    it('permite MPE A acessar próprio documento', async () => {
      const context = criarContexto(usuarioMpeA, documentoA.id);

      await expect(ownershipGuard.canActivate(context)).resolves.toBe(true);
    });

    it('nega MPE A acessar documento de MPE B', async () => {
      const context = criarContexto(usuarioMpeA, documentoB.id);

      await expect(ownershipGuard.canActivate(context)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('permite MPE B acessar próprio documento', async () => {
      const context = criarContexto(usuarioMpeB, documentoB.id);

      await expect(ownershipGuard.canActivate(context)).resolves.toBe(true);
    });

    it('nega MPE B acessar documento de MPE A', async () => {
      const context = criarContexto(usuarioMpeB, documentoA.id);

      await expect(ownershipGuard.canActivate(context)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('nega acesso quando o documento não existe', async () => {
      const context = criarContexto(usuarioMpeA, 'documento-inexistente');

      await expect(ownershipGuard.canActivate(context)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });

  describe('RBAC — RolesGuard', () => {
    let rolesGuard: RolesGuard;

    beforeEach(() => {
      reflector = {
        getAllAndOverride: jest.fn(),
      } as unknown as Reflector;

      rolesGuard = new RolesGuard(reflector);
    });

    it('permite ADMIN em rota exclusiva de ADMIN', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.ADMIN]);

      const context = criarContexto(usuarioAdmin);

      expect(rolesGuard.canActivate(context)).toBe(true);
    });

    it('nega GESTOR em rota exclusiva de ADMIN', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.ADMIN]);

      const context = criarContexto(usuarioGestor);

      expect(rolesGuard.canActivate(context)).toBe(false);
    });

    it('nega MPE em rota exclusiva de ADMIN', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.ADMIN]);

      const context = criarContexto(usuarioMpeA);

      expect(rolesGuard.canActivate(context)).toBe(false);
    });

    it('permite GESTOR em rota de GESTOR', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.GESTOR]);

      const context = criarContexto(usuarioGestor);

      expect(rolesGuard.canActivate(context)).toBe(true);
    });

    it('nega MPE em rota exclusiva de GESTOR', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.GESTOR]);

      const context = criarContexto(usuarioMpeA);

      expect(rolesGuard.canActivate(context)).toBe(false);
    });

    it('permite MPE em rota de MPE', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Perfil.MPE]);

      const context = criarContexto(usuarioMpeA);

      expect(rolesGuard.canActivate(context)).toBe(true);
    });

    it('nega acesso quando não existe usuário autenticado', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Perfil.MPE]);

      const context = criarContexto(undefined);

      expect(rolesGuard.canActivate(context)).toBe(false);
    });
  });
});
