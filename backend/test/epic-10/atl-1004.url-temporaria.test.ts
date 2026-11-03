import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';

import { AuditAction } from '../../src/domain/audit/audit-event';
import { StatusUsuario } from '../../src/domain/enums';
import {
  semearCadastro,
  type CenarioCadastro,
} from '../../src/testing/builders/cadastro-admin.builder';
import { criarAppAdminHttp, type AppAdminHttp } from './support/admin-http-app';

describe('ATL-1004 — ADMIN abre documento por URL temporária (HTTP)', () => {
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
    unitOfWork.sessoes.sessoes.length = 0;
    http.gerarUrlAssinada.mockClear();

    cenario = semearCadastro(unitOfWork);
    cookieAdmin = await http.autenticar(cenario.admin);
  });

  const gerar = (documentoId: string, cookie?: string) =>
    http.requisitar({
      metodo: 'GET',
      url: `/api/v1/admin/documentos/${documentoId}/url`,
      cookie,
    });

  it('gera URL assinada com expiração curta e sem expor o storageKey', async () => {
    const [documento] = cenario.documentos;

    const resposta = await gerar(documento.id, cookieAdmin);

    expect(resposta.status).toBe(200);
    expect(resposta.corpo).toEqual({
      url: 'https://exemplo.test/assinada?sig=abc',
      expiraEmSegundos: 120,
    });
    expect(JSON.stringify(resposta.corpo)).not.toContain(documento.storageKey);

    // O storage recebe a chave interna e o tempo de expiração configurado.
    expect(http.gerarUrlAssinada).toHaveBeenCalledWith({
      storageKey: documento.storageKey,
      mimeType: documento.mimeType,
      expiresInSeconds: 120,
    });
  });

  it('audita a visualização com empresa, tipo e versão', async () => {
    const [documento] = cenario.documentos;

    await gerar(documento.id, cookieAdmin);

    expect(http.unitOfWork.auditorias.auditorias).toEqual([
      expect.objectContaining({
        autorId: cenario.admin.id,
        acao: AuditAction.DOCUMENTO_VISUALIZADO,
        entidadeId: documento.id,
        metadados: expect.objectContaining({
          empresaId: cenario.empresa.id,
          tipo: documento.tipo,
          versao: 1,
        }),
      }),
    ]);
  });

  it('responde 404 para documento inexistente, sem auditar nem chamar o storage', async () => {
    const resposta = await gerar('nao-existe', cookieAdmin);

    expect(resposta.status).toBe(404);
    expect(resposta.corpo.error.code).toBe('DOCUMENTO_NAO_ENCONTRADO');
    expect(http.gerarUrlAssinada).not.toHaveBeenCalled();
    expect(http.unitOfWork.auditorias.auditorias).toHaveLength(0);
  });

  it('recusa identificador malformado (400)', async () => {
    expect((await gerar('abc%20def', cookieAdmin)).status).toBe(400);
  });

  it('responde 503 e não audita quando o armazenamento está indisponível', async () => {
    http.gerarUrlAssinada.mockRejectedValueOnce(new Error('storage fora'));

    const resposta = await gerar(cenario.documentos[0].id, cookieAdmin);

    expect(resposta.status).toBeGreaterThanOrEqual(500);
    expect(JSON.stringify(resposta.corpo)).not.toContain(
      cenario.documentos[0].storageKey,
    );
    expect(http.unitOfWork.auditorias.auditorias).toHaveLength(0);
  });

  it('só ADMIN autenticado: 401 sem login, 403 para o MPE dono do documento', async () => {
    const [documento] = cenario.documentos;

    expect((await gerar(documento.id)).status).toBe(401);

    cenario.usuarioMpe.status = StatusUsuario.ATIVO;
    const cookieMpe = await http.autenticar(cenario.usuarioMpe);

    expect((await gerar(documento.id, cookieMpe)).status).toBe(403);
    expect(http.gerarUrlAssinada).not.toHaveBeenCalled();
  });

  it('a rota antiga de URL assinada (GET em /mpe/documentos) não existe mais', async () => {
    const resposta = await http.requisitar({
      metodo: 'GET',
      url: `/api/v1/mpe/documentos/${cenario.documentos[0].id}/url-assinada`,
      cookie: cookieAdmin,
    });

    expect(resposta.status).toBe(404);
  });
});
