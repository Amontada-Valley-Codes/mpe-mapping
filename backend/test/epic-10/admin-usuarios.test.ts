import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';

import { Perfil, StatusUsuario } from '../../src/domain/enums';
import { criarUsuario } from '../../src/testing/builders/cadastro-admin.builder';
import type { PaginaUsuarios } from '../../src/application/auth/services/listar-usuarios.service';
import { criarAppAdminHttp, type AppAdminHttp } from './support/admin-http-app';

describe('ADMIN lista usuários (HTTP)', () => {
  let http: AppAdminHttp;
  let cookieAdmin: string;
  let cookieGestor: string;

  beforeAll(async () => {
    http = await criarAppAdminHttp();
  });

  afterAll(async () => {
    await http.fechar();
  });

  beforeEach(async () => {
    const { unitOfWork } = http;
    unitOfWork.usuarios.usuarios.length = 0;
    unitOfWork.sessoes.sessoes.length = 0;

    const admin = criarUsuario(Perfil.ADMIN);
    const gestor = criarUsuario(Perfil.GESTOR, StatusUsuario.ATIVO, {
      nome: 'Joana Gestora',
      criadoEm: new Date('2026-11-03T10:00:00Z'),
    });
    unitOfWork.usuarios.usuarios.push(
      admin,
      gestor,
      criarUsuario(Perfil.MPE, StatusUsuario.ATIVO, {
        criadoEm: new Date('2026-11-02T10:00:00Z'),
      }),
      criarUsuario(Perfil.MPE, StatusUsuario.PENDENTE, {
        criadoEm: new Date('2026-11-01T10:00:00Z'),
      }),
      criarUsuario(Perfil.CADASTRADO),
    );
    cookieAdmin = await http.autenticar(admin);
    cookieGestor = await http.autenticar(gestor);
  });

  const listar = async (query = '', cookie = cookieAdmin) => {
    const r = await http.requisitar({
      metodo: 'GET',
      url: `/api/v1/admin/usuarios${query}`,
      cookie,
    });
    return { status: r.status, corpo: r.corpo as PaginaUsuarios };
  };

  it('devolve a página, o total e o total de cada perfil, sem dados sensíveis', async () => {
    const resposta = await listar();

    expect(resposta.status).toBe(200);
    expect(resposta.corpo).toMatchObject({
      total: 5,
      pagina: 1,
      limite: 20,
      totalPaginas: 1,
      totaisPorPerfil: { ADMIN: 1, GESTOR: 1, MPE: 2, CADASTRADO: 1 },
    });
    expect(Object.keys(resposta.corpo.itens[0]).sort()).toEqual([
      'criadoEm',
      'email',
      'id',
      'nome',
      'organizacao',
      'perfil',
      'status',
      'ultimoAcessoEm',
    ]);
  });

  it('filtra por perfil e busca, e os totais por perfil continuam da base inteira', async () => {
    const empresas = await listar('?perfil=MPE');
    expect(empresas.corpo.itens).toHaveLength(2);
    expect(empresas.corpo.total).toBe(2);
    expect(empresas.corpo.totaisPorPerfil.GESTOR).toBe(1);

    const busca = await listar('?busca=joana');
    expect(busca.corpo.itens.map((u) => u.nome)).toEqual(['Joana Gestora']);
  });

  it('pagina do mais novo para o mais antigo', async () => {
    const pagina2 = await listar('?perfil=MPE&limite=1&pagina=2');
    expect(pagina2.corpo).toMatchObject({ total: 2, totalPaginas: 2 });
    expect(pagina2.corpo.itens[0].status).toBe(StatusUsuario.PENDENTE);
  });

  it('recusa perfil inválido e quem não é admin', async () => {
    expect((await listar('?perfil=CHEFE')).status).toBe(400);
    expect((await listar('', cookieGestor)).status).toBe(403);
  });
});

describe('ADMIN desativa e reativa usuários (HTTP)', () => {
  let http: AppAdminHttp;
  let cookieAdmin: string;
  let adminId: string;
  let gestorId: string;
  let pendenteId: string;
  let cookieGestor: string;

  beforeAll(async () => {
    http = await criarAppAdminHttp();
  });

  afterAll(async () => {
    await http.fechar();
  });

  beforeEach(async () => {
    const { unitOfWork } = http;
    unitOfWork.usuarios.usuarios.length = 0;
    unitOfWork.sessoes.sessoes.length = 0;
    unitOfWork.auditorias.auditorias.length = 0;

    const admin = criarUsuario(Perfil.ADMIN);
    const gestor = criarUsuario(Perfil.GESTOR);
    const pendente = criarUsuario(Perfil.MPE, StatusUsuario.PENDENTE);
    unitOfWork.usuarios.usuarios.push(admin, gestor, pendente);
    adminId = admin.id;
    gestorId = gestor.id;
    pendenteId = pendente.id;
    cookieAdmin = await http.autenticar(admin);
    cookieGestor = await http.autenticar(gestor);
  });

  const alterar = (id: string, ativo: unknown, cookie = cookieAdmin) =>
    http.requisitar({
      metodo: 'PATCH',
      url: `/api/v1/admin/usuarios/${id}/situacao`,
      cookie,
      corpo: { ativo },
    });

  it('desativar derruba as sessões na hora e é auditado; reativar volta a ATIVO', async () => {
    const desativado = await alterar(gestorId, false);
    expect(desativado.status).toBe(200);
    expect(desativado.corpo).toEqual({ id: gestorId, status: 'INATIVO' });

    // A sessão aberta do gestor não serve mais.
    const comSessaoVelha = await http.requisitar({
      metodo: 'GET',
      url: '/api/v1/auth/me',
      cookie: cookieGestor,
    });
    expect(comSessaoVelha.status).toBe(401);

    const reativado = await alterar(gestorId, true);
    expect(reativado.corpo).toEqual({ id: gestorId, status: 'ATIVO' });

    expect(
      http.unitOfWork.auditorias.auditorias.map((a) => [a.acao, a.autorId]),
    ).toEqual([
      ['USUARIO_DESATIVADO', adminId],
      ['USUARIO_REATIVADO', adminId],
    ]);
  });

  it('repetir a mesma situação não muda nada nem audita de novo', async () => {
    await alterar(gestorId, true);
    expect(http.unitOfWork.auditorias.auditorias).toHaveLength(0);
  });

  it('recusa a própria conta, quem está pendente, corpo inválido e quem não é admin', async () => {
    expect((await alterar(adminId, false)).status).toBe(409);
    expect((await alterar(pendenteId, false)).status).toBe(409);
    expect((await alterar(gestorId, 'sim')).status).toBe(400);
    expect((await alterar('nao-existe', false)).status).toBe(404);
    expect((await alterar(pendenteId, false, cookieGestor)).status).toBe(403);
  });
});
