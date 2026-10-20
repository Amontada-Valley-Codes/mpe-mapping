import 'dotenv/config';

import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';

import { randomUUID, createHash } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';

import { createTestApp, closeTestApp } from '../helpers/create-test-app';
import { JwtAccessTokenService } from '../../src/infrastructure/auth/jwt-access-token.service';
import { Perfil, StatusUsuario } from '../../src/domain/enums';

describe('ATL-0503 — Confirmar cadastro da empresa (E2E)', () => {
  let app!: Awaited<ReturnType<typeof createTestApp>>;
  let prisma: PrismaClient | undefined;

  const usuariosCriados: string[] = [];
  let sequenciaCnpj = 0;

  const jwtService = new JwtAccessTokenService();

  function gerarCnpjValido(): string {
    const raiz = `${String(Date.now() + sequenciaCnpj++)
      .slice(-8)
      .padStart(8, '1')}0001`;

    const calcularDigito = (base: string, pesos: number[]): string => {
      const soma = base
        .split('')
        .reduce(
          (total, digito, indice) => total + Number(digito) * pesos[indice],
          0,
        );

      const resto = soma % 11;

      return String(resto < 2 ? 0 : 11 - resto);
    };

    const primeiroDigito = calcularDigito(
      raiz,
      [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
    );

    const baseComPrimeiroDigito = raiz + primeiroDigito;

    const segundoDigito = calcularDigito(
      baseComPrimeiroDigito,
      [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2],
    );

    return raiz + primeiroDigito + segundoDigito;
  }

  beforeAll(async () => {
    const connectionString = process.env.DATABASE_URL?.trim();

    if (!connectionString) {
      throw new Error('DATABASE_URL não configurada para os testes E2E.');
    }

    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    });

    await prisma.$connect();

    app = await createTestApp();
  });

  afterAll(async () => {
    try {
      if (prisma && usuariosCriados.length > 0) {
        await prisma.empresa.deleteMany({
          where: {
            usuarioId: {
              in: usuariosCriados,
            },
          },
        });

        await prisma.sessao.deleteMany({
          where: {
            usuarioId: {
              in: usuariosCriados,
            },
          },
        });

        await prisma.auditoria.deleteMany({
          where: {
            autorId: {
              in: usuariosCriados,
            },
          },
        });

        await prisma.usuario.deleteMany({
          where: {
            id: {
              in: usuariosCriados,
            },
          },
        });
      }
    } finally {
      if (prisma) {
        await prisma.$disconnect();
      }

      if (app) {
        await closeTestApp(app);
      }

      jest.restoreAllMocks();
    }
  });

  async function criarUsuarioAutenticado(perfil: Perfil = Perfil.MPE) {
    if (!prisma) {
      throw new Error('Prisma não foi inicializado.');
    }

    const identificador = randomUUID();
    const email = `atl0503-${identificador}@teste.local`;

    const usuario = await prisma.usuario.create({
      data: {
        nome: 'Usuário E2E ATL-0503',
        email,
        emailNormalizado: email.toLowerCase(),
        senhaHash: 'hash-apenas-para-teste',
        perfil,
        status: StatusUsuario.ATIVO,
        primeiroAcessoPendente: false,
      },
    });

    usuariosCriados.push(usuario.id);

    const sessao = await prisma.sessao.create({
      data: {
        usuarioId: usuario.id,
        refreshTokenHash: createHash('sha256')
          .update(randomUUID())
          .digest('hex'),
        expiraEm: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const accessToken = await jwtService.gerar({
      sub: usuario.id,
      perfil: perfil as import('../../src/domain/enums').Perfil,
      sid: sessao.id,
    });

    return {
      usuario,
      accessToken,
    };
  }

  async function gerarCsrf() {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/csrf',
    });

    expect(response.statusCode).toBe(200);

    const body = response.json();
    const setCookie = response.headers['set-cookie'];
    const csrfCookie = Array.isArray(setCookie) ? setCookie[0] : setCookie;

    expect(csrfCookie).toBeDefined();

    return {
      token: body.data.csrfToken as string,
      cookie: csrfCookie!.split(';')[0],
    };
  }

  async function confirmarCadastro(
    accessToken: string,
    payload: Record<string, unknown>,
  ) {
    const csrf = await gerarCsrf();

    return app.inject({
      method: 'POST',
      url: '/api/v1/empresas/confirmar',
      headers: {
        origin: 'http://localhost:3000',
        cookie: `${csrf.cookie}; access_token=${accessToken}`,
        'x-csrf-token': csrf.token,
      },
      payload,
    });
  }

  it('deve cadastrar uma empresa para usuário MPE autenticado', async () => {
    const { usuario, accessToken } = await criarUsuarioAutenticado();

    const cnpj = gerarCnpjValido();

    const response = await confirmarCadastro(accessToken, {
      cnpj,
      razaoSocial: '  Empresa E2E ATL-0503 LTDA  ',
      nomeFantasia: 'Empresa E2E',
      municipio: 'Itapipoca',
      uf: 'CE',
    });

    expect(response.statusCode).toBe(201);

    const body = response.json();

    expect(body).toMatchObject({
      cnpj,
      razaoSocial: 'Empresa E2E ATL-0503 LTDA',
      municipio: 'Itapipoca',
      estadoAcesso: 'PENDENTE',
      statusCadastro: 'DOCUMENTOS_PENDENTES',
    });

    expect(body.id).toBeDefined();

    const empresaSalva = await prisma!.empresa.findUnique({
      where: {
        cnpj,
      },
    });

    expect(empresaSalva).not.toBeNull();
    expect(empresaSalva?.usuarioId).toBe(usuario.id);
    expect(empresaSalva?.razaoSocial).toBe('Empresa E2E ATL-0503 LTDA');
  });

  it('deve rejeitar requisição sem autenticação', async () => {
    const csrf = await gerarCsrf();

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/empresas/confirmar',
      headers: {
        origin: 'http://localhost:3000',
        cookie: csrf.cookie,
        'x-csrf-token': csrf.token,
      },
      payload: {
        cnpj: gerarCnpjValido(),
        razaoSocial: 'Empresa sem autenticação',
      },
    });

    expect(response.statusCode).toBe(401);
  });

  it('deve rejeitar usuário que não possui perfil MPE', async () => {
    const { accessToken } = await criarUsuarioAutenticado(Perfil.GESTOR);

    const response = await confirmarCadastro(accessToken, {
      cnpj: gerarCnpjValido(),
      razaoSocial: 'Empresa de usuário gestor',
    });

    expect(response.statusCode).toBe(403);
  });

  it('deve rejeitar CNPJ com formato inválido', async () => {
    const { accessToken } = await criarUsuarioAutenticado();

    const response = await confirmarCadastro(accessToken, {
      cnpj: '123',
      razaoSocial: 'Empresa com CNPJ inválido',
    });

    expect(response.statusCode).toBe(400);
  });

  it('deve rejeitar CNPJ já cadastrado', async () => {
    if (!prisma) {
      throw new Error('Prisma não foi inicializado.');
    }

    const usuarioExistente = await criarUsuarioAutenticado();
    const usuarioNovo = await criarUsuarioAutenticado();
    const cnpj = gerarCnpjValido();

    await prisma.empresa.create({
      data: {
        usuarioId: usuarioExistente.usuario.id,
        cnpj,
        razaoSocial: 'Empresa previamente cadastrada',
      },
    });

    const response = await confirmarCadastro(usuarioNovo.accessToken, {
      cnpj,
      razaoSocial: 'Tentativa de cadastro duplicado',
    });

    expect(response.statusCode).toBe(409);
  });

  it('deve rejeitar usuário que já possui uma empresa', async () => {
    if (!prisma) {
      throw new Error('Prisma não foi inicializado.');
    }

    const { usuario, accessToken } = await criarUsuarioAutenticado();

    await prisma.empresa.create({
      data: {
        usuarioId: usuario.id,
        cnpj: gerarCnpjValido(),
        razaoSocial: 'Empresa já vinculada ao usuário',
      },
    });

    const response = await confirmarCadastro(accessToken, {
      cnpj: gerarCnpjValido(),
      razaoSocial: 'Segunda empresa do mesmo usuário',
    });

    expect(response.statusCode).toBe(409);
  });

  it('deve rejeitar razão social composta apenas por espaços', async () => {
    const { accessToken } = await criarUsuarioAutenticado();

    const response = await confirmarCadastro(accessToken, {
      cnpj: gerarCnpjValido(),
      razaoSocial: '     ',
    });

    expect(response.statusCode).toBe(400);
  });

  it('deve rejeitar razão social acima de 255 caracteres', async () => {
    const { accessToken } = await criarUsuarioAutenticado();

    const response = await confirmarCadastro(accessToken, {
      cnpj: gerarCnpjValido(),
      razaoSocial: 'A'.repeat(256),
    });

    expect(response.statusCode).toBe(400);
  });

  it('deve rejeitar propriedades não permitidas no corpo', async () => {
    const { accessToken } = await criarUsuarioAutenticado();

    const response = await confirmarCadastro(accessToken, {
      cnpj: gerarCnpjValido(),
      razaoSocial: 'Empresa com campo adicional',
      usuarioId: 'usuario-forjado',
    });

    expect(response.statusCode).toBe(400);
  });
});
