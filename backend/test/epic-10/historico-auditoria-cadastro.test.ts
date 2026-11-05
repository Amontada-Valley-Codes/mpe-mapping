import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';

import { AuditAction } from '../../src/domain/audit/audit-event';
import {
  Perfil,
  StatusCadastro,
  StatusUsuario,
  TipoDocumento,
} from '../../src/domain/enums';
import {
  criarUsuario,
  semearCadastro,
  type CenarioCadastro,
} from '../../src/testing/builders/cadastro-admin.builder';
import { criarAppAdminHttp, type AppAdminHttp } from './support/admin-http-app';

describe('GET /admin/cadastros/:empresaId/auditoria (HTTP)', () => {
  let http: AppAdminHttp;
  let cenario: CenarioCadastro;
  let outro: CenarioCadastro;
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
    unitOfWork.documentos.documentos.length = 0;
    unitOfWork.auditorias.auditorias.length = 0;
    unitOfWork.decisoes.decisoes.length = 0;
    unitOfWork.notificacoesCadastro.notificacoes.length = 0;
    unitOfWork.sessoes.sessoes.length = 0;

    cenario = semearCadastro(unitOfWork);
    outro = semearCadastro(unitOfWork);
    cookieAdmin = await http.autenticar(cenario.admin);
  });

  const historico = (empresaId: string, cookie?: string, consulta = '') =>
    http.requisitar({
      metodo: 'GET',
      url: `/api/v1/admin/cadastros/${empresaId}/auditoria${consulta}`,
      cookie,
    });

  const usar = (metodo: 'GET' | 'POST', url: string, corpo?: unknown) =>
    http.requisitar({ metodo, url, cookie: cookieAdmin, corpo });

  it('reúne análise aberta, visualização de documento e decisão, com responsável e data', async () => {
    const base = `/api/v1/admin/cadastros/${cenario.empresa.id}`;

    await usar('GET', base);
    await usar('GET', `/api/v1/admin/documentos/${cenario.documentos[1].id}/url`);
    await usar('POST', `${base}/solicitar-correcao`, {
      tipoDocumento: TipoDocumento.CONTRATO_SOCIAL,
      motivo: 'Falta a última página.',
    });

    const resposta = await historico(cenario.empresa.id, cookieAdmin);

    expect(resposta.status).toBe(200);
    expect(resposta.corpo).toMatchObject({ total: 3, pagina: 1, totalPaginas: 1 });

    const acoes = resposta.corpo.itens.map((e: { acao: string }) => e.acao);

    expect(acoes).toEqual(
      expect.arrayContaining([
        AuditAction.CADASTRO_ANALISE_ACESSADA,
        AuditAction.DOCUMENTO_VISUALIZADO,
        AuditAction.CORRECAO_SOLICITADA,
      ]),
    );

    // Mais recente primeiro; cada evento diz quem fez, quando e o quê.
    for (const evento of resposta.corpo.itens) {
      expect(evento.responsavel).toEqual({
        id: cenario.admin.id,
        nome: cenario.admin.nome,
      });
      expect(new Date(evento.ocorridoEm).getTime()).not.toBeNaN();
    }

    const decisao = resposta.corpo.itens.find(
      (e: { acao: string }) => e.acao === AuditAction.CORRECAO_SOLICITADA,
    );

    expect(decisao).toMatchObject({
      motivo: 'Falta a última página.',
      statusAnterior: StatusCadastro.EM_ANALISE,
      statusNovo: StatusCadastro.CORRECAO_NECESSARIA,
    });

    const visualizacao = resposta.corpo.itens.find(
      (e: { acao: string }) => e.acao === AuditAction.DOCUMENTO_VISUALIZADO,
    );

    expect(visualizacao.documento).toEqual({
      id: cenario.documentos[1].id,
      tipo: cenario.documentos[1].tipo,
      versao: 1,
    });
  });

  it('mostra ações do sistema sem responsável', async () => {
    await http.unitOfWork.auditorias.registrar({
      autorId: null,
      acao: AuditAction.CADASTRO_ENVIADO_PARA_ANALISE,
      entidade: 'Empresa',
      entidadeId: cenario.empresa.id,
      requestId: 'worker',
      dadosAntes: { statusCadastro: StatusCadastro.PROCESSANDO },
      dadosDepois: { statusCadastro: StatusCadastro.EM_ANALISE },
    });

    const resposta = await historico(cenario.empresa.id, cookieAdmin);

    expect(resposta.corpo.itens[0]).toMatchObject({
      acao: AuditAction.CADASTRO_ENVIADO_PARA_ANALISE,
      responsavel: null,
      statusAnterior: StatusCadastro.PROCESSANDO,
      statusNovo: StatusCadastro.EM_ANALISE,
    });
  });

  it('não mistura eventos de outro cadastro', async () => {
    await usar('GET', `/api/v1/admin/cadastros/${outro.empresa.id}`);
    await usar('GET', `/api/v1/admin/documentos/${outro.documentos[0].id}/url`);

    const resposta = await historico(cenario.empresa.id, cookieAdmin);

    expect(resposta.corpo.total).toBe(0);
    expect(resposta.corpo.itens).toEqual([]);
  });

  it('pagina o histórico', async () => {
    for (let i = 0; i < 5; i += 1) {
      await usar('GET', `/api/v1/admin/cadastros/${cenario.empresa.id}`);
    }

    const resposta = await historico(cenario.empresa.id, cookieAdmin, '?limite=2&pagina=2');

    expect(resposta.corpo).toMatchObject({ pagina: 2, limite: 2, total: 5, totalPaginas: 3 });
    expect(resposta.corpo.itens).toHaveLength(2);
  });

  it('não devolve dados internos nem sensíveis', async () => {
    await usar('GET', `/api/v1/admin/documentos/${cenario.documentos[0].id}/url`);

    const texto = JSON.stringify((await historico(cenario.empresa.id, cookieAdmin)).corpo);

    expect(texto).not.toContain('storageKey');
    expect(texto).not.toContain('privado/');
    expect(texto).not.toContain('metadados');
    expect(texto).not.toContain('senha');
  });

  it('responde 404 para cadastro inexistente e 400 para parâmetros inválidos', async () => {
    expect((await historico('nao-existe', cookieAdmin)).status).toBe(404);
    expect((await historico('abc%20def', cookieAdmin)).status).toBe(400);

    for (const consulta of ['?limite=500', '?pagina=0', '?x=1']) {
      expect((await historico(cenario.empresa.id, cookieAdmin, consulta)).status).toBe(400);
    }
  });

  it('só ADMIN: 401 sem login, 403 para MPE e GESTOR', async () => {
    expect((await historico(cenario.empresa.id)).status).toBe(401);

    cenario.usuarioMpe.status = StatusUsuario.ATIVO;
    const gestor = criarUsuario(Perfil.GESTOR);
    http.unitOfWork.usuarios.usuarios.push(gestor);

    for (const usuario of [cenario.usuarioMpe, gestor]) {
      const resposta = await historico(cenario.empresa.id, await http.autenticar(usuario));

      expect(resposta.status).toBe(403);
    }
  });
});
