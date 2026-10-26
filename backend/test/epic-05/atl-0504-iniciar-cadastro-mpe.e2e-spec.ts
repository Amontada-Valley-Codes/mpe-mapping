import 'dotenv/config';

import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';

import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';

import { createTestApp, closeTestApp } from '../helpers/create-test-app';

/**
 * Atenção: este teste grava no banco configurado em DATABASE_URL.
 * Todos os registros criados são removidos no afterAll.
 *
 * O endpoint tem limite de 5 requisições por minuto por IP, por isso o
 * arquivo faz exatamente 5 chamadas a POST /api/v1/mpe/cadastro.
 */
describe('ATL-0504 — Iniciar cadastro MPE (E2E)', () => {
  let app: Awaited<ReturnType<typeof createTestApp>>;
  let prisma: PrismaClient;

  const emailsCriados: string[] = [];
  const cnpjsCriados: string[] = [];
  let apiExternaDisponivel = true;

  function gerarCnpjValido(): string {
    const raiz = `${String(Date.now())
      .slice(-8)
      .padStart(8, '1')}0001`;

    const digito = (base: string, pesos: number[]): string => {
      const soma = base
        .split('')
        .reduce((total, d, i) => total + Number(d) * pesos[i], 0);
      const resto = soma % 11;

      return String(resto < 2 ? 0 : 11 - resto);
    };

    const d1 = digito(raiz, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
    const d2 = digito(raiz + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);

    return raiz + d1 + d2;
  }

  function novoEmail(): string {
    const email = `atl0504-${randomUUID()}@teste.local`;
    emailsCriados.push(email);

    return email;
  }

  async function gerarCsrf() {
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/csrf',
    });

    expect(response.statusCode).toBe(200);

    const setCookie = response.headers['set-cookie'];
    const cookie = Array.isArray(setCookie) ? setCookie[0] : setCookie;

    return {
      token: response.json().data.csrfToken as string,
      cookie: cookie!.split(';')[0],
    };
  }

  async function iniciarCadastro(payload: Record<string, unknown>) {
    const csrf = await gerarCsrf();

    return app.inject({
      method: 'POST',
      url: '/api/v1/mpe/cadastro',
      headers: {
        origin: 'http://localhost:3000',
        cookie: csrf.cookie,
        'x-csrf-token': csrf.token,
      },
      payload,
    });
  }

  beforeAll(async () => {
    const connectionString = process.env.DATABASE_URL?.trim();

    if (!connectionString) {
      throw new Error('DATABASE_URL não configurada para os testes E2E.');
    }

    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
    await prisma.$connect();

    // Simula a OpenCNPJ: devolve os dados do CNPJ pedido na URL.
    global.fetch = jest.fn<typeof fetch>().mockImplementation(async (url) => {
      if (!apiExternaDisponivel) {
        throw new TypeError('fetch failed');
      }

      const cnpj = String(url).split('/').pop();

      return new Response(
        JSON.stringify({
          cnpj,
          razao_social: 'Empresa E2E ATL-0504 LTDA',
          nome_fantasia: 'Empresa E2E',
          situacao_cadastral: 'Ativa',
          cep: '60000000',
          logradouro: 'Rua Teste',
          numero: '100',
          bairro: 'Centro',
          municipio: 'Fortaleza',
          uf: 'CE',
          QSA: [{ nome_socio: 'Maria da Silva' }],
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    });

    app = await createTestApp();
  });

  afterAll(async () => {
    try {
      const usuarios = await prisma.usuario.findMany({
        where: { emailNormalizado: { in: emailsCriados } },
        select: { id: true },
      });
      const usuarioIds = usuarios.map((usuario) => usuario.id);

      const empresas = await prisma.empresa.findMany({
        where: { cnpj: { in: cnpjsCriados } },
        select: { id: true },
      });
      const empresaIds = empresas.map((empresa) => empresa.id);

      await prisma.sessao.deleteMany({
        where: { usuarioId: { in: usuarioIds } },
      });
      await prisma.consultaCnpj.deleteMany({
        where: { empresaId: { in: empresaIds } },
      });
      await prisma.auditoria.deleteMany({
        where: { autorId: { in: usuarioIds } },
      });
      await prisma.empresa.deleteMany({ where: { id: { in: empresaIds } } });
      await prisma.usuario.deleteMany({ where: { id: { in: usuarioIds } } });
    } finally {
      await prisma.$disconnect();
      await closeTestApp(app);
      jest.restoreAllMocks();
    }
  });

  const corpo = (email: string, cnpj: string) => ({
    responsavelNome: 'Maria da Silva',
    email,
    senha: 'senha-forte-123',
    cnpj,
  });

  const cnpj = gerarCnpjValido();
  const email = novoEmail();
  let cookieSessaoCadastro = '';

  it('deve criar usuário PENDENTE, empresa em RASCUNHO, consulta e auditoria', async () => {
    cnpjsCriados.push(cnpj);

    const response = await iniciarCadastro(corpo(email, cnpj));

    expect(response.statusCode).toBe(201);

    const { data } = response.json();

    expect(data).toEqual({
      empresaId: expect.any(String),
      statusCadastro: 'RASCUNHO',
      proximaEtapa: 'CONFIRMAR_DADOS',
    });
    expect(JSON.stringify(response.json())).not.toContain('senha');

    const usuario = await prisma.usuario.findUniqueOrThrow({
      where: { emailNormalizado: email.toLowerCase() },
    });

    expect(usuario.perfil).toBe('MPE');
    expect(usuario.status).toBe('PENDENTE');
    expect(usuario.senhaHash).not.toContain('senha-forte-123');

    const empresa = await prisma.empresa.findUniqueOrThrow({
      where: { id: data.empresaId },
    });

    expect(empresa.usuarioId).toBe(usuario.id);
    expect(empresa.cnpj).toBe(cnpj);
    expect(empresa.statusCadastro).toBe('RASCUNHO');
    expect(empresa.razaoSocial).toBe('Empresa E2E ATL-0504 LTDA');

    const consultas = await prisma.consultaCnpj.findMany({
      where: { empresaId: empresa.id },
    });

    expect(consultas).toHaveLength(1);
    expect(consultas[0].provedor).toBe('OPENCNPJ');
    expect(consultas[0].sucesso).toBe(true);
    expect(consultas[0].respostaHash).toMatch(/^[0-9a-f]{64}$/);

    const auditorias = await prisma.auditoria.findMany({
      where: { autorId: usuario.id, acao: 'CADASTRO_MPE_INICIADO' },
    });

    expect(auditorias).toHaveLength(1);

    // Sessão limitada ao cadastro, entregue apenas por cookies HttpOnly.
    const cookies = ([] as string[]).concat(
      (response.headers['set-cookie'] as string[] | string | undefined) ?? [],
    );
    const cookieAcesso = cookies.find((c) => c.startsWith('access_token='));
    const cookieRefresh = cookies.find((c) => c.startsWith('refresh_token='));

    expect(cookieAcesso).toContain('HttpOnly');
    expect(cookieRefresh).toContain('HttpOnly');

    const sessoes = await prisma.sessao.findMany({
      where: { usuarioId: usuario.id },
    });

    expect(sessoes).toHaveLength(1);

    // A sessão limitada não acessa rotas fora do fluxo de cadastro.
    const me = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { cookie: cookieAcesso!.split(';')[0] },
    });

    expect(me.statusCode).toBe(403);

    cookieSessaoCadastro = cookieAcesso!.split(';')[0];
  });

  it('deve confirmar o rascunho com a sessão limitada e rejeitar uma segunda confirmação', async () => {
    const confirmar = async () => {
      const csrf = await gerarCsrf();

      return app.inject({
        method: 'POST',
        url: '/api/v1/mpe/cadastro/confirmar',
        headers: {
          origin: 'http://localhost:3000',
          cookie: `${csrf.cookie}; ${cookieSessaoCadastro}`,
          'x-csrf-token': csrf.token,
        },
      });
    };

    const primeira = await confirmar();

    expect(primeira.statusCode).toBe(201);
    expect(primeira.json().data).toEqual({
      empresaId: expect.any(String),
      statusCadastro: 'DOCUMENTOS_PENDENTES',
      proximaEtapa: 'ENVIAR_DOCUMENTOS',
    });

    const empresa = await prisma.empresa.findUniqueOrThrow({
      where: { cnpj },
    });

    expect(empresa.statusCadastro).toBe('DOCUMENTOS_PENDENTES');

    const auditorias = await prisma.auditoria.findMany({
      where: { entidadeId: empresa.id, acao: 'CADASTRO_MPE_CONFIRMADO' },
    });

    expect(auditorias).toHaveLength(1);

    const segunda = await confirmar();

    expect(segunda.statusCode).toBe(409);
    expect(segunda.json().error.code).toBe('CADASTRO_FORA_DO_RASCUNHO');
  });

  it('deve rejeitar CNPJ duplicado sem criar novo usuário', async () => {
    const outroEmail = novoEmail();

    const response = await iniciarCadastro(corpo(outroEmail, cnpj));

    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('CNPJ_JA_CADASTRADO');

    const usuario = await prisma.usuario.findUnique({
      where: { emailNormalizado: outroEmail.toLowerCase() },
    });

    expect(usuario).toBeNull();
  });

  it('deve rejeitar e-mail duplicado', async () => {
    const outroCnpj = gerarCnpjValidoDiferente(cnpj);

    const response = await iniciarCadastro(corpo(email, outroCnpj));

    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('EMAIL_JA_CADASTRADO');

    const empresa = await prisma.empresa.findUnique({
      where: { cnpj: outroCnpj },
    });

    expect(empresa).toBeNull();
  });

  it('deve rejeitar um corpo inválido', async () => {
    const response = await iniciarCadastro({
      ...corpo(novoEmail(), cnpj),
      senha: '123',
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('VALIDACAO_FALHOU');
  });

  it('não deve criar nada quando a OpenCNPJ está indisponível', async () => {
    apiExternaDisponivel = false;

    const novoCnpj = gerarCnpjValidoDiferente(cnpj);
    const novoEmailIndisponivel = novoEmail();

    const response = await iniciarCadastro(
      corpo(novoEmailIndisponivel, novoCnpj),
    );

    apiExternaDisponivel = true;

    expect(response.statusCode).toBe(503);
    expect(response.json().error.code).toBe('SERVICO_EXTERNO_INDISPONIVEL');

    expect(
      await prisma.usuario.findUnique({
        where: { emailNormalizado: novoEmailIndisponivel.toLowerCase() },
      }),
    ).toBeNull();
    expect(
      await prisma.empresa.findUnique({ where: { cnpj: novoCnpj } }),
    ).toBeNull();
  });

  /** Gera um CNPJ válido diferente de `existente`, alterando a filial. */
  function gerarCnpjValidoDiferente(existente: string): string {
    const raiz = existente.slice(0, 8);

    for (let filial = 2; filial < 9999; filial++) {
      const base = raiz + String(filial).padStart(4, '0');
      const pesos1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
      const pesos2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

      const calc = (b: string, p: number[]) => {
        const resto =
          b.split('').reduce((t, d, i) => t + Number(d) * p[i], 0) % 11;
        return String(resto < 2 ? 0 : 11 - resto);
      };

      const d1 = calc(base, pesos1);
      const d2 = calc(base + d1, pesos2);
      const candidato = base + d1 + d2;

      if (candidato !== existente) {
        return candidato;
      }
    }

    throw new Error('Não foi possível gerar um CNPJ diferente.');
  }
});
