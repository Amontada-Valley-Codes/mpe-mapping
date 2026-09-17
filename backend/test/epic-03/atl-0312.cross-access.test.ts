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
import { OwnershipGuard } from '../../src/infrastructure/auth/guards/ownership.guard';
import { RolesGuard } from '../../src/infrastructure/auth/guards/roles.guard';
import { EmpresaOwnershipReader } from '../../src/infrastructure/auth/ownership/empresa-ownership-reader';
import { DocumentoOwnershipReader } from '../../src/infrastructure/auth/ownership/documento-ownership-reader';
import { FakeUnitOfWork } from '../../src/testing/fakes/fake-unit-of-work';

describe('ATL-0312 — Cross Access / Ownership', () => {
  let unitOfWork: FakeUnitOfWork;
  let guard: OwnershipGuard;

  let resource: 'empresa' | 'documento' = 'empresa';

  const usuarioMpeA = {
    id: 'usuario-mpe-a',
    nome: 'MPE A',
    email: 'mpe-a@atlas.test',
    emailNormalizado: 'mpe-a@atlas.test',
    perfil: Perfil.MPE,
    status: StatusUsuario.ATIVO,
    primeiroAcessoPendente: false,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
    inativadoEm: null,
  };

  const usuarioMpeB = {
    id: 'usuario-mpe-b',
    nome: 'MPE B',
    email: 'mpe-b@atlas.test',
    emailNormalizado: 'mpe-b@atlas.test',
    perfil: Perfil.MPE,
    status: StatusUsuario.ATIVO,
    primeiroAcessoPendente: false,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
    inativadoEm: null,
  };

  const empresaA = {
    id: 'empresa-a',
    usuarioId: usuarioMpeA.id,

    cnpj: '00000000000101',

    razaoSocial: 'Empresa A',
    nomeFantasia: 'Empresa A',
    situacaoCadastral: 'ATIVA',

    statusCadastro: StatusCadastro.DOCUMENTOS_PENDENTES,

    cep: null,
    logradouro: null,
    numero: null,
    complemento: null,
    bairro: null,
    municipio: null,
    codigoMunicipio: null,
    uf: null,

    latitude: null,
    longitude: null,

    criadoEm: new Date(),
    atualizadoEm: new Date(),
    inativadoEm: null,
  };

  const empresaB = {
    id: 'empresa-b',
    usuarioId: usuarioMpeB.id,

    cnpj: '00000000000202',

    razaoSocial: 'Empresa B',
    nomeFantasia: 'Empresa B',
    situacaoCadastral: 'ATIVA',

    statusCadastro: StatusCadastro.DOCUMENTOS_PENDENTES,

    cep: null,
    logradouro: null,
    numero: null,
    complemento: null,
    bairro: null,
    municipio: null,
    codigoMunicipio: null,
    uf: null,

    latitude: null,
    longitude: null,

    criadoEm: new Date(),
    atualizadoEm: new Date(),
    inativadoEm: null,
  };

  const documentoA = {
    id: 'documento-a',
    empresaId: empresaA.id,

    tipo: TipoDocumento.CARTAO_CNPJ,
    versao: 1,
    atual: true,

    storageKey: 'documentos/empresa-a/cartao-cnpj.pdf',
    nomeOriginal: 'cartao-cnpj.pdf',
    mimeType: 'application/pdf',
    tamanhoBytes: 1024,
    sha256: 'hash-documento-a',

    status: StatusDocumento.RECEBIDO,

    criadoEm: new Date(),
    atualizadoEm: new Date(),
    substituidoEm: null,
  };

  const documentoB = {
    id: 'documento-b',
    empresaId: empresaB.id,

    tipo: TipoDocumento.CARTAO_CNPJ,
    versao: 1,
    atual: true,

    storageKey: 'documentos/empresa-b/cartao-cnpj.pdf',
    nomeOriginal: 'cartao-cnpj.pdf',
    mimeType: 'application/pdf',
    tamanhoBytes: 1024,
    sha256: 'hash-documento-b',

    status: StatusDocumento.RECEBIDO,

    criadoEm: new Date(),
    atualizadoEm: new Date(),
    substituidoEm: null,
  };

  function criarContexto(
    usuario: {
      id: string;
      perfil: Perfil;
    },
    id: string,
  ) {
    return {
      getHandler: () => ({}),
      getClass: () => ({}),

      switchToHttp: () => ({
        getRequest: () => ({
          user: usuario,
          params: {
            id,
          },
        }),
      }),
    } as any;
  }

  beforeEach(() => {
    unitOfWork = new FakeUnitOfWork();

    resource = 'empresa';

    unitOfWork.empresas.empresas.push(empresaA, empresaB);

    unitOfWork.documentos.documentos.push(documentoA, documentoB);

    const reflector = new Reflector();

    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockImplementation(() => resource);

    const empresaOwnershipReader = new EmpresaOwnershipReader(unitOfWork);

    const documentoOwnershipReader = new DocumentoOwnershipReader(unitOfWork);

    guard = new OwnershipGuard(
      reflector,
      empresaOwnershipReader,
      documentoOwnershipReader,
      unitOfWork,
    );
  });

  it('permite MPE acessar a própria empresa', async () => {
    const contexto = criarContexto(
      {
        id: usuarioMpeA.id,
        perfil: Perfil.MPE,
      },
      empresaA.id,
    );

    const resultado = await guard.canActivate(contexto);

    expect(resultado).toBe(true);
  });

  it('nega MPE A acessar empresa B', async () => {
    const contexto = criarContexto(
      {
        id: usuarioMpeA.id,
        perfil: Perfil.MPE,
      },
      empresaB.id,
    );

    await expect(guard.canActivate(contexto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('nega MPE B acessar empresa A', async () => {
    const contexto = criarContexto(
      {
        id: usuarioMpeB.id,
        perfil: Perfil.MPE,
      },
      empresaA.id,
    );

    await expect(guard.canActivate(contexto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('permite ADMIN acessar empresa de outro usuário', async () => {
    const contexto = criarContexto(
      {
        id: 'usuario-admin',
        perfil: Perfil.ADMIN,
      },
      empresaB.id,
    );

    const resultado = await guard.canActivate(contexto);

    expect(resultado).toBe(true);
  });

  it('permite GESTOR acessar empresa de outro usuário', async () => {
    const contexto = criarContexto(
      {
        id: 'usuario-gestor',
        perfil: Perfil.GESTOR,
      },
      empresaA.id,
    );

    const resultado = await guard.canActivate(contexto);

    expect(resultado).toBe(true);
  });

  it('permite MPE A acessar próprio documento', async () => {
    resource = 'documento';

    const contexto = criarContexto(
      {
        id: usuarioMpeA.id,
        perfil: Perfil.MPE,
      },
      documentoA.id,
    );

    const resultado = await guard.canActivate(contexto);

    expect(resultado).toBe(true);
  });

  it('nega MPE A acessar documento de MPE B', async () => {
    resource = 'documento';

    const contexto = criarContexto(
      {
        id: usuarioMpeA.id,
        perfil: Perfil.MPE,
      },
      documentoB.id,
    );

    await expect(guard.canActivate(contexto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('permite MPE B acessar próprio documento', async () => {
    resource = 'documento';

    const contexto = criarContexto(
      {
        id: usuarioMpeB.id,
        perfil: Perfil.MPE,
      },
      documentoB.id,
    );

    const resultado = await guard.canActivate(contexto);

    expect(resultado).toBe(true);
  });

  it('nega MPE B acessar documento de MPE A', async () => {
    resource = 'documento';

    const contexto = criarContexto(
      {
        id: usuarioMpeB.id,
        perfil: Perfil.MPE,
      },
      documentoA.id,
    );

    await expect(guard.canActivate(contexto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('nega acesso quando o recurso não existe', async () => {
    resource = 'empresa';

    const contexto = criarContexto(
      {
        id: usuarioMpeA.id,
        perfil: Perfil.MPE,
      },
      'empresa-inexistente',
    );

    await expect(guard.canActivate(contexto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('nega acesso quando o documento não existe', async () => {
    resource = 'documento';

    const contexto = criarContexto(
      {
        id: usuarioMpeA.id,
        perfil: Perfil.MPE,
      },
      'documento-inexistente',
    );

    await expect(guard.canActivate(contexto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('nega acesso quando o parâmetro id não é informado', async () => {
    resource = 'empresa';

    const contexto = {
      getHandler: () => ({}),
      getClass: () => ({}),

      switchToHttp: () => ({
        getRequest: () => ({
          user: {
            id: usuarioMpeA.id,
            perfil: Perfil.MPE,
          },
          params: {},
        }),
      }),
    } as any;

    await expect(guard.canActivate(contexto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('nega acesso quando não existe usuário autenticado', async () => {
    resource = 'empresa';

    const contexto = {
      getHandler: () => ({}),
      getClass: () => ({}),

      switchToHttp: () => ({
        getRequest: () => ({
          params: {
            id: empresaA.id,
          },
        }),
      }),
    } as any;

    const resultado = await guard.canActivate(contexto);

    expect(resultado).toBe(false);
  });

  describe('RBAC — RolesGuard', () => {
    let rolesGuard: RolesGuard;
    let reflector: Reflector;

    beforeEach(() => {
      reflector = new Reflector();

      rolesGuard = new RolesGuard(reflector);
    });

    function criarContextoComPerfil(perfil?: Perfil) {
      return {
        getHandler: () => ({}),
        getClass: () => ({}),

        switchToHttp: () => ({
          getRequest: () => ({
            ...(perfil
              ? {
                  user: {
                    id: `usuario-${perfil}`,
                    perfil,
                  },
                }
              : {}),
          }),
        }),
      } as any;
    }

    it('permite ADMIN em rota exclusiva de ADMIN', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.ADMIN]);

      const resultado = rolesGuard.canActivate(
        criarContextoComPerfil(Perfil.ADMIN),
      );

      expect(resultado).toBe(true);
    });

    it('nega GESTOR em rota exclusiva de ADMIN', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.ADMIN]);

      const resultado = rolesGuard.canActivate(
        criarContextoComPerfil(Perfil.GESTOR),
      );

      expect(resultado).toBe(false);
    });

    it('nega MPE em rota exclusiva de ADMIN', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.ADMIN]);

      const resultado = rolesGuard.canActivate(
        criarContextoComPerfil(Perfil.MPE),
      );

      expect(resultado).toBe(false);
    });

    it('permite GESTOR em rota de GESTOR', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.GESTOR]);

      const resultado = rolesGuard.canActivate(
        criarContextoComPerfil(Perfil.GESTOR),
      );

      expect(resultado).toBe(true);
    });

    it('nega MPE em rota exclusiva de GESTOR', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.GESTOR]);

      const resultado = rolesGuard.canActivate(
        criarContextoComPerfil(Perfil.MPE),
      );

      expect(resultado).toBe(false);
    });

    it('permite MPE em rota de MPE', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Perfil.MPE]);

      const resultado = rolesGuard.canActivate(
        criarContextoComPerfil(Perfil.MPE),
      );

      expect(resultado).toBe(true);
    });

    it('nega acesso quando não existe usuário autenticado', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.ADMIN]);

      const resultado = rolesGuard.canActivate(criarContextoComPerfil());

      expect(resultado).toBe(false);
    });
  });

  /* aaaaaaaaaaaaaaaaaa */
  describe('RBAC — RolesGuard', () => {
    let rolesGuard: RolesGuard;
    let reflector: Reflector;

    beforeEach(() => {
      reflector = new Reflector();

      rolesGuard = new RolesGuard(reflector);
    });

    function criarContextoComPerfil(perfil?: Perfil) {
      return {
        getHandler: () => ({}),
        getClass: () => ({}),

        switchToHttp: () => ({
          getRequest: () => ({
            ...(perfil
              ? {
                  user: {
                    id: `usuario-${perfil}`,
                    perfil,
                  },
                }
              : {}),
          }),
        }),
      } as any;
    }

    it('permite ADMIN em rota exclusiva de ADMIN', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.ADMIN]);

      const resultado = rolesGuard.canActivate(
        criarContextoComPerfil(Perfil.ADMIN),
      );

      expect(resultado).toBe(true);
    });

    it('nega GESTOR em rota exclusiva de ADMIN', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.ADMIN]);

      const resultado = rolesGuard.canActivate(
        criarContextoComPerfil(Perfil.GESTOR),
      );

      expect(resultado).toBe(false);
    });

    it('nega MPE em rota exclusiva de ADMIN', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.ADMIN]);

      const resultado = rolesGuard.canActivate(
        criarContextoComPerfil(Perfil.MPE),
      );

      expect(resultado).toBe(false);
    });

    it('permite GESTOR em rota de GESTOR', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.GESTOR]);

      const resultado = rolesGuard.canActivate(
        criarContextoComPerfil(Perfil.GESTOR),
      );

      expect(resultado).toBe(true);
    });

    it('nega MPE em rota exclusiva de GESTOR', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.GESTOR]);

      const resultado = rolesGuard.canActivate(
        criarContextoComPerfil(Perfil.MPE),
      );

      expect(resultado).toBe(false);
    });

    it('permite MPE em rota de MPE', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Perfil.MPE]);

      const resultado = rolesGuard.canActivate(
        criarContextoComPerfil(Perfil.MPE),
      );

      expect(resultado).toBe(true);
    });

    it('nega acesso quando não existe usuário autenticado', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([Perfil.ADMIN]);

      const resultado = rolesGuard.canActivate(criarContextoComPerfil());

      expect(resultado).toBe(false);
    });
  });

  it('não altera a empresa quando MPE tenta acessar empresa de outro usuário', async () => {
    resource = 'empresa';

    const empresaAntes = structuredClone(empresaB);

    const contexto = criarContexto(
      {
        id: usuarioMpeA.id,
        perfil: Perfil.MPE,
      },
      empresaB.id,
    );

    await expect(guard.canActivate(contexto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    const empresaDepois = await unitOfWork.empresas.buscarPorId(empresaB.id);

    expect(empresaDepois).toEqual(empresaAntes);
  });
});
