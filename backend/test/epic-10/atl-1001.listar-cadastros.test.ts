import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';

import { StatusCadastro } from '../../src/domain/enums';
import {
  criarEmpresa,
  criarUsuario,
} from '../../src/testing/builders/cadastro-admin.builder';
import { Perfil, StatusUsuario } from '../../src/domain/enums';
import { criarAppAdminHttp, type AppAdminHttp } from './support/admin-http-app';

describe('ATL-1001 — ADMIN lista cadastros (HTTP)', () => {
  let http: AppAdminHttp;
  let cookieAdmin: string;

  beforeAll(async () => {
    http = await criarAppAdminHttp();
  });

  afterAll(async () => {
    await http.fechar();
  });

  beforeEach(async () => {
    const { unitOfWork } = http;

    unitOfWork.usuarios.usuarios.length = 0;
    unitOfWork.empresas.empresas.length = 0;
    unitOfWork.sessoes.sessoes.length = 0;

    const admin = criarUsuario(Perfil.ADMIN);
    unitOfWork.usuarios.usuarios.push(admin);
    cookieAdmin = await http.autenticar(admin);

    const status = [
      StatusCadastro.EM_ANALISE,
      StatusCadastro.EM_ANALISE,
      StatusCadastro.PROCESSANDO,
      StatusCadastro.APROVADO,
    ];

    status.forEach((statusCadastro, indice) => {
      const mpe = criarUsuario(Perfil.MPE, StatusUsuario.PENDENTE);
      unitOfWork.usuarios.usuarios.push(mpe);
      unitOfWork.empresas.empresas.push(
        criarEmpresa(mpe.id, statusCadastro, {
          razaoSocial: `Empresa ${indice} LTDA`,
          criadoEm: new Date(`2026-10-0${indice + 1}T10:00:00Z`),
        }),
      );
    });
  });

  it('lista só os cadastros em análise em /pendentes, do mais novo para o mais antigo', async () => {
    const resposta = await http.requisitar({
      metodo: 'GET',
      url: '/api/v1/admin/cadastros/pendentes',
      cookie: cookieAdmin,
    });

    expect(resposta.status).toBe(200);
    expect(resposta.corpo.total).toBe(2);
    expect(resposta.corpo.itens.map((i: { razaoSocial: string }) => i.razaoSocial)).toEqual([
      'Empresa 1 LTDA',
      'Empresa 0 LTDA',
    ]);
    expect(
      resposta.corpo.itens.every(
        (i: { statusCadastro: string }) => i.statusCadastro === StatusCadastro.EM_ANALISE,
      ),
    ).toBe(true);
  });

  it('devolve só o resumo de cada cadastro, sem dados internos', async () => {
    const resposta = await http.requisitar({
      metodo: 'GET',
      url: '/api/v1/admin/cadastros/pendentes',
      cookie: cookieAdmin,
    });

    expect(Object.keys(resposta.corpo.itens[0]).sort()).toEqual([
      'cnpj',
      'empresaId',
      'municipio',
      'nomeFantasia',
      'razaoSocial',
      'solicitadoEm',
      'statusCadastro',
      'uf',
    ]);
  });

  it('filtra por status, busca e pagina', async () => {
    const porStatus = await http.requisitar({
      metodo: 'GET',
      url: '/api/v1/admin/cadastros?status=APROVADO',
      cookie: cookieAdmin,
    });

    expect(porStatus.corpo.total).toBe(1);

    const porBusca = await http.requisitar({
      metodo: 'GET',
      url: '/api/v1/admin/cadastros?busca=empresa%203',
      cookie: cookieAdmin,
    });

    expect(porBusca.corpo.itens).toHaveLength(1);

    const paginado = await http.requisitar({
      metodo: 'GET',
      url: '/api/v1/admin/cadastros?limite=2&pagina=2',
      cookie: cookieAdmin,
    });

    expect(paginado.corpo).toMatchObject({ pagina: 2, limite: 2, total: 4, totalPaginas: 2 });
    expect(paginado.corpo.itens).toHaveLength(2);
  });

  it('recusa filtros inválidos com 400', async () => {
    for (const consulta of ['status=QUALQUER', 'limite=1000', 'pagina=0', 'x=1']) {
      const resposta = await http.requisitar({
        metodo: 'GET',
        url: `/api/v1/admin/cadastros?${consulta}`,
        cookie: cookieAdmin,
      });

      expect(resposta.status).toBe(400);
    }
  });

  it('exige autenticação (401) e perfil ADMIN (403)', async () => {
    const semLogin = await http.requisitar({
      metodo: 'GET',
      url: '/api/v1/admin/cadastros/pendentes',
    });

    expect(semLogin.status).toBe(401);

    const mpe = criarUsuario(Perfil.MPE);
    const gestor = criarUsuario(Perfil.GESTOR);
    http.unitOfWork.usuarios.usuarios.push(mpe, gestor);

    for (const usuario of [mpe, gestor]) {
      const resposta = await http.requisitar({
        metodo: 'GET',
        url: '/api/v1/admin/cadastros/pendentes',
        cookie: await http.autenticar(usuario),
      });

      expect(resposta.status).toBe(403);
    }
  });

  it('aceita vários status separados por vírgula (ex.: os em andamento)', async () => {
    const resposta = await http.requisitar({
      metodo: 'GET',
      url: '/api/v1/admin/cadastros?status=PROCESSANDO,APROVADO',
      cookie: cookieAdmin,
    });

    expect(resposta.status).toBe(200);
    expect(resposta.corpo.total).toBe(2);

    const invalido = await http.requisitar({
      metodo: 'GET',
      url: '/api/v1/admin/cadastros?status=PROCESSANDO,QUALQUER',
      cookie: cookieAdmin,
    });
    expect(invalido.status).toBe(400);
  });
});
