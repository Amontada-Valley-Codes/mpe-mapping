import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';

import { AuditAction } from '../../src/domain/audit/audit-event';
import {
  Perfil,
  ResultadoConferencia,
  StatusCadastro,
  StatusDocumento,
  TipoDocumento,
} from '../../src/domain/enums';
import {
  criarUsuario,
  semearCadastro,
  type CenarioCadastro,
} from '../../src/testing/builders/cadastro-admin.builder';
import { criarAppAdminHttp, type AppAdminHttp } from './support/admin-http-app';

describe('ATL-1002 / ATL-1003 — ADMIN consulta a análise do cadastro (HTTP)', () => {
  let http: AppAdminHttp;
  let cenario: CenarioCadastro;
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
    unitOfWork.consultasCnpj.consultas.length = 0;
    unitOfWork.conferencias.conferencias.length = 0;
    unitOfWork.sessoes.sessoes.length = 0;

    cenario = semearCadastro(unitOfWork);
    cookieAdmin = await http.autenticar(cenario.admin);

    await unitOfWork.consultasCnpj.registrar({
      empresaId: cenario.empresa.id,
      provedor: 'opencnpj',
      dadosNormalizados: {
        cnpj: cenario.empresa.cnpj,
        razaoSocial: 'Razão da Receita SA',
      },
      respostaHash: 'f'.repeat(64),
      sucesso: true,
      consultadoEm: new Date('2026-10-02T09:00:00Z'),
    });
  });

  const detalhar = (empresaId: string, cookie?: string) =>
    http.requisitar({
      metodo: 'GET',
      url: `/api/v1/admin/cadastros/${empresaId}`,
      cookie,
    });

  it('mostra cabeçalho, dados declarados, OpenCNPJ, conferência, documentos e histórico', async () => {
    cenario.documentos[0].status = StatusDocumento.ILEGIVEL;

    http.unitOfWork.conferencias.conferencias.push({
      id: 'conf-1',
      empresaId: cenario.empresa.id,
      documentoId: cenario.documentos[0].id,
      campo: 'razaoSocial',
      fonteReferencia: 'opencnpj',
      fonteDocumento: 'cartao_cnpj',
      valorReferencia: 'Razão da Receita SA',
      valorExtraido: 'Outra Razão',
      resultado: ResultadoConferencia.DIVERGENTE,
      confianca: 0.8,
      detalhes: null,
      criadoEm: new Date(),
    });

    const resposta = await detalhar(cenario.empresa.id, cookieAdmin);

    expect(resposta.status).toBe(200);
    expect(resposta.corpo.cabecalho).toMatchObject({
      empresaId: cenario.empresa.id,
      statusCadastro: StatusCadastro.EM_ANALISE,
      responsavel: { email: cenario.usuarioMpe.email },
    });
    expect(resposta.corpo.dadosDeclarados.razaoSocial).toBe('Empresa Teste LTDA');
    expect(resposta.corpo.dadosOpenCnpj.dados.razaoSocial).toBe('Razão da Receita SA');
    expect(resposta.corpo.conferencia.resumo.divergentes).toBe(1);
    expect(resposta.corpo.conferencia.campos[0]).toMatchObject({
      campo: 'razaoSocial',
      valorReferencia: 'Razão da Receita SA',
      valorExtraido: 'Outra Razão',
    });
    // A análise lista os documentos obrigatórios: só o cartão CNPJ.
    expect(resposta.corpo.documentos).toHaveLength(1);
    expect(resposta.corpo.documentos[0]).toMatchObject({
      tipo: TipoDocumento.CARTAO_CNPJ,
      status: StatusDocumento.ILEGIVEL,
      versao: 1,
    });
    expect(resposta.corpo.historicoCorrecoes).toEqual([]);
  });

  it('não expõe storageKey, hashes, usuarioId nem dados internos', async () => {
    const resposta = await detalhar(cenario.empresa.id, cookieAdmin);
    const texto = JSON.stringify(resposta.corpo);

    expect(texto).not.toContain('storageKey');
    expect(texto).not.toContain('privado/');
    expect(texto).not.toContain('f'.repeat(64));
    expect(texto).not.toContain('a'.repeat(64));
    expect(texto).not.toContain('usuarioId');
    expect(texto).not.toContain('senha');
  });

  it('registra o acesso na auditoria', async () => {
    const resposta = await detalhar(cenario.empresa.id, cookieAdmin);

    expect(resposta.status).toBe(200);
    expect(http.unitOfWork.auditorias.auditorias).toEqual([
      expect.objectContaining({
        autorId: cenario.admin.id,
        acao: AuditAction.CADASTRO_ANALISE_ACESSADA,
        entidadeId: cenario.empresa.id,
      }),
    ]);
  });

  it('responde 404 para cadastro inexistente e 400 para identificador malformado', async () => {
    const inexistente = await detalhar('nao-existe', cookieAdmin);

    expect(inexistente.status).toBe(404);
    expect(inexistente.corpo.error.code).toBe('CADASTRO_NAO_ENCONTRADO');

    const malformado = await detalhar('abc%20def', cookieAdmin);

    expect(malformado.status).toBe(400);
  });

  it('MPE e GESTOR não acessam a análise (403) e sem login é 401', async () => {
    expect((await detalhar(cenario.empresa.id)).status).toBe(401);

    // O próprio dono do cadastro também não pode usar a rota administrativa.
    const ativo = cenario.usuarioMpe;
    ativo.status = 'ATIVO' as typeof ativo.status;

    const resposta = await detalhar(cenario.empresa.id, await http.autenticar(ativo));

    expect(resposta.status).toBe(403);

    const gestor = criarUsuario(Perfil.GESTOR);
    http.unitOfWork.usuarios.usuarios.push(gestor);

    expect(
      (await detalhar(cenario.empresa.id, await http.autenticar(gestor))).status,
    ).toBe(403);
    expect(http.unitOfWork.auditorias.auditorias).toHaveLength(0);
  });
});
