import 'dotenv/config';

import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from '@jest/globals';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client';

describe('Database constraints (e2e)', () => {
  let prisma: PrismaClient;

  const identificador = `atl0207-${Date.now()}`;

  const emailPrincipal = `${identificador}@teste.local`;

  const cnpjPrincipal = String(Date.now())
    .slice(-14)
    .padStart(14, '1');

  const storageKeyPrincipal =
    `tests/${identificador}/documento.pdf`;

  let usuarioId: string | undefined;
  let empresaId: string | undefined;
  let documentoId: string | undefined;

  const usuariosAuxiliaresIds: string[] = [];

  beforeAll(async () => {
    const connectionString =
      process.env.DATABASE_URL?.trim();

    if (!connectionString) {
      throw new Error(
        'DATABASE_URL não configurada para os testes de integração.',
      );
    }

    const adapter = new PrismaPg({
      connectionString,
    });

    prisma = new PrismaClient({
      adapter,
    });

    await prisma.$connect();

    const usuario = await prisma.usuario.create({
      data: {
        nome: 'Usuário Constraint ATL-0207',

        email: emailPrincipal,

        emailNormalizado:
          emailPrincipal.toLowerCase(),

        senhaHash:
          'hash-apenas-para-teste',

        perfil: 'MPE',
      },
    });

    usuarioId = usuario.id;

    const empresa = await prisma.empresa.create({
      data: {
        usuarioId,

        cnpj: cnpjPrincipal,

        razaoSocial:
          'Empresa Constraint ATL-0207',
      },
    });

    empresaId = empresa.id;

    const documento =
      await prisma.documento.create({
        data: {
          empresaId,

          tipo: 'CARTAO_CNPJ',

          versao: 1,

          storageKey:
            storageKeyPrincipal,

          nomeOriginal:
            'documento-teste.pdf',

          mimeType:
            'application/pdf',

          tamanhoBytes: 1024,

          sha256: 'a'.repeat(64),
        },
      });

    documentoId = documento.id;
  });

  afterAll(async () => {
    if (!prisma) {
      return;
    }

    /*
     * O cleanup é feito respeitando a ordem das
     * foreign keys configuradas com onDelete: Restrict.
     *
     * Também fazemos verificações dos IDs para evitar
     * um deleteMany amplo caso o beforeAll falhe
     * parcialmente.
     */

    if (documentoId) {
      await prisma.analiseDocumento.deleteMany({
        where: {
          documentoId,
        },
      });
    }

    if (empresaId || documentoId) {
      await prisma.conferencia.deleteMany({
        where: {
          OR: [
            ...(empresaId
              ? [{ empresaId }]
              : []),

            ...(documentoId
              ? [{ documentoId }]
              : []),
          ],
        },
      });
    }

    if (empresaId) {
      await prisma.documento.deleteMany({
        where: {
          empresaId,
        },
      });

      await prisma.consultaCnpj.deleteMany({
        where: {
          empresaId,
        },
      });

      await prisma.decisaoCadastro.deleteMany({
        where: {
          empresaId,
        },
      });

      await prisma.empresa.deleteMany({
        where: {
          id: empresaId,
        },
      });
    }

    if (usuarioId) {
      await prisma.sessao.deleteMany({
        where: {
          usuarioId,
        },
      });

      await prisma.auditoria.deleteMany({
        where: {
          autorId: usuarioId,
        },
      });

      await prisma.usuario.deleteMany({
        where: {
          id: usuarioId,
        },
      });
    }

    if (usuariosAuxiliaresIds.length > 0) {
      await prisma.sessao.deleteMany({
        where: {
          usuarioId: {
            in: usuariosAuxiliaresIds,
          },
        },
      });

      await prisma.auditoria.deleteMany({
        where: {
          autorId: {
            in: usuariosAuxiliaresIds,
          },
        },
      });

      await prisma.usuario.deleteMany({
        where: {
          id: {
            in: usuariosAuxiliaresIds,
          },
        },
      });
    }

    /*
     * Segurança adicional caso algum teste tenha
     * criado um usuário auxiliar e falhado antes
     * de armazenarmos seu ID.
     */
    await prisma.usuario.deleteMany({
      where: {
        emailNormalizado: {
          startsWith: identificador,
        },
      },
    });

    await prisma.$disconnect();
  });

  it('deve recusar email normalizado duplicado', async () => {
    await expect(
      prisma.usuario.create({
        data: {
          nome: 'Usuário Duplicado',

          email:
            emailPrincipal.toUpperCase(),

          emailNormalizado:
            emailPrincipal.toLowerCase(),

          senhaHash:
            'outro-hash',

          perfil: 'MPE',
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('deve recusar CNPJ duplicado', async () => {
    const segundoEmail =
      `${identificador}-cnpj@teste.local`;

    const segundoUsuario =
      await prisma.usuario.create({
        data: {
          nome:
            'Usuário CNPJ Duplicado',

          email:
            segundoEmail,

          emailNormalizado:
            segundoEmail.toLowerCase(),

          senhaHash:
            'hash-teste',

          perfil: 'MPE',
        },
      });

    usuariosAuxiliaresIds.push(
      segundoUsuario.id,
    );

    await expect(
      prisma.empresa.create({
        data: {
          usuarioId:
            segundoUsuario.id,

          cnpj:
            cnpjPrincipal,

          razaoSocial:
            'Empresa com CNPJ duplicado',
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('deve recusar segunda empresa para o mesmo usuário', async () => {
    if (!usuarioId) {
      throw new Error(
        'Usuário principal não foi criado.',
      );
    }

    const outroCnpj =
      `${cnpjPrincipal.slice(0, 12)}99`;

    await expect(
      prisma.empresa.create({
        data: {
          usuarioId,

          cnpj:
            outroCnpj,

          razaoSocial:
            'Segunda empresa do usuário',
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('deve recusar storageKey duplicado', async () => {
    if (!empresaId) {
      throw new Error(
        'Empresa principal não foi criada.',
      );
    }

    await expect(
      prisma.documento.create({
        data: {
          empresaId,

          tipo:
            'CONTRATO_SOCIAL',

          versao: 1,

          storageKey:
            storageKeyPrincipal,

          nomeOriginal:
            'outro-documento.pdf',

          mimeType:
            'application/pdf',

          tamanhoBytes: 2048,

          sha256:
            'b'.repeat(64),
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('deve recusar versão duplicada do mesmo tipo de documento', async () => {
    if (!empresaId) {
      throw new Error(
        'Empresa principal não foi criada.',
      );
    }

    await expect(
      prisma.documento.create({
        data: {
          empresaId,

          tipo:
            'CARTAO_CNPJ',

          versao: 1,

          storageKey:
            `tests/${identificador}/outra-chave.pdf`,

          nomeOriginal:
            'cartao-cnpj-duplicado.pdf',

          mimeType:
            'application/pdf',

          tamanhoBytes: 1024,

          sha256:
            'c'.repeat(64),
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('deve permitir apenas uma análise por documento', async () => {
    if (!documentoId) {
      throw new Error(
        'Documento principal não foi criado.',
      );
    }

    await prisma.analiseDocumento.create({
      data: {
        documentoId,

        provedor:
          'TESTE_ATL_0207',

        camposExtraidos: {
          razaoSocial:
            'Empresa Constraint ATL-0207',
        },
      },
    });

    await expect(
      prisma.analiseDocumento.create({
        data: {
          documentoId,

          provedor:
            'OUTRO_TESTE',

          camposExtraidos: {},
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('deve recusar refreshTokenHash duplicado', async () => {
    if (!usuarioId) {
      throw new Error(
        'Usuário principal não foi criado.',
      );
    }

    const refreshTokenHash =
      `refresh-${identificador}`;

    await prisma.sessao.create({
      data: {
        usuarioId,

        refreshTokenHash,

        expiraEm: new Date(
          Date.now() +
            60 * 60 * 1000,
        ),
      },
    });

    await expect(
      prisma.sessao.create({
        data: {
          usuarioId,

          refreshTokenHash,

          expiraEm: new Date(
            Date.now() +
              2 * 60 * 60 * 1000,
          ),
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('deve recusar foreign key inexistente', async () => {
    const cnpjInexistente =
      `${cnpjPrincipal.slice(0, 12)}88`;

    await expect(
      prisma.empresa.create({
        data: {
          usuarioId:
            'usuario-inexistente-atl0207',

          cnpj:
            cnpjInexistente,

          razaoSocial:
            'Empresa FK Inválida',
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2003',
    });
  });

  it('deve impedir exclusão de usuário que possui empresa vinculada', async () => {
    if (!usuarioId) {
      throw new Error(
        'Usuário principal não foi criado.',
      );
    }

    await expect(
      prisma.usuario.delete({
        where: {
          id: usuarioId,
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2003',
    });

    const usuario =
      await prisma.usuario.findUnique({
        where: {
          id: usuarioId,
        },
      });

    expect(usuario).not.toBeNull();
  });
});