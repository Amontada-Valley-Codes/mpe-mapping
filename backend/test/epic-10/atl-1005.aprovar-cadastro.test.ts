import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';

import { AuditAction } from '../../src/domain/audit/audit-event';
import {
  StatusCadastro,
  StatusDocumento,
  StatusUsuario,
  TipoDocumento,
} from '../../src/domain/enums';
import {
  semearCadastro,
  type CenarioCadastro,
} from '../../src/testing/builders/cadastro-admin.builder';
import { criarAppAdminHttp, type AppAdminHttp } from './support/admin-http-app';

describe('ATL-1005 — ADMIN aprova cadastro (HTTP)', () => {
  let http: AppAdminHttp;
  let cenario: CenarioCadastro;
  let cookieAdmin: string;

  beforeAll(async () => {
    http = await criarAppAdminHttp();
  });

  afterAll(async () => {
    await http.fechar();
  });

  async function preparar(
    opcoes: Parameters<typeof semearCadastro>[1] = {},
  ): Promise<void> {
    const { unitOfWork } = http;

    unitOfWork.usuarios.usuarios.length = 0;
    unitOfWork.empresas.empresas.length = 0;
    unitOfWork.documentos.documentos.length = 0;
    unitOfWork.auditorias.auditorias.length = 0;
    unitOfWork.decisoes.decisoes.length = 0;
    unitOfWork.notificacoesCadastro.notificacoes.length = 0;
    unitOfWork.sessoes.sessoes.length = 0;
    http.email.enviados.length = 0;
    http.geocode.mockClear();

    cenario = semearCadastro(unitOfWork, opcoes);
    cookieAdmin = await http.autenticar(cenario.admin);
  }

  beforeEach(() => preparar());

  const aprovar = (cookie?: string, id = cenario.empresa.id) =>
    http.requisitar({
      metodo: 'POST',
      url: `/api/v1/admin/cadastros/${id}/aprovar`,
      cookie,
    });

  it('aprova e produz todos os efeitos: estado, usuário, decisão, auditoria, localização e e-mail', async () => {
    const resposta = await aprovar(cookieAdmin);

    expect(resposta.status).toBe(200);
    expect(resposta.corpo).toMatchObject({
      empresaId: cenario.empresa.id,
      statusCadastro: StatusCadastro.APROVADO,
      jaAprovado: false,
      geolocalizacao: 'ATUALIZADA',
    });

    const { unitOfWork, email } = http;

    expect(unitOfWork.empresas.empresas[0]).toMatchObject({
      statusCadastro: StatusCadastro.APROVADO,
      latitude: -3.73,
    });
    expect(
      unitOfWork.usuarios.usuarios.find((u) => u.id === cenario.usuarioMpe.id)?.status,
    ).toBe(StatusUsuario.ATIVO);
    expect(unitOfWork.decisoes.decisoes).toHaveLength(1);
    expect(unitOfWork.auditorias.auditorias).toEqual([
      expect.objectContaining({
        autorId: cenario.admin.id,
        acao: AuditAction.CADASTRO_MPE_APROVADO,
      }),
    ]);
    expect(email.enviados).toHaveLength(1);
    expect(email.enviados[0].para).toBe(cenario.usuarioMpe.email);
  });

  it('a resposta não vaza a entidade nem dados internos', async () => {
    const resposta = await aprovar(cookieAdmin);

    expect(Object.keys(resposta.corpo).sort()).toEqual([
      'decisaoId',
      'empresaId',
      'geolocalizacao',
      'jaAprovado',
      'statusCadastro',
    ]);
  });

  it('é idempotente: a segunda chamada responde igual e não duplica efeitos', async () => {
    await aprovar(cookieAdmin);
    const segunda = await aprovar(cookieAdmin);

    expect(segunda.status).toBe(200);
    expect(segunda.corpo).toMatchObject({ jaAprovado: true, decisaoId: null });
    expect(http.unitOfWork.decisoes.decisoes).toHaveLength(1);
    expect(http.unitOfWork.auditorias.auditorias).toHaveLength(1);
    expect(http.email.enviados).toHaveLength(1);
  });

  it('bloqueia com 422 quando falta documento e informa quais', async () => {
    // Só um documento opcional: falta o cartão CNPJ.
    await preparar({ tiposPresentes: [TipoDocumento.CONTRATO_SOCIAL] });

    const resposta = await aprovar(cookieAdmin);

    expect(resposta.status).toBe(422);
    expect(resposta.corpo.error.code).toBe('DOCUMENTOS_OBRIGATORIOS_PENDENTES');
    expect(resposta.corpo.error.details).toEqual([
      { field: TipoDocumento.CARTAO_CNPJ, message: 'Documento não enviado.' },
    ]);
    expect(http.unitOfWork.empresas.empresas[0].statusCadastro).toBe(StatusCadastro.EM_ANALISE);
    expect(http.email.enviados).toHaveLength(0);
  });

  it('bloqueia com 422 quando um documento atual não foi lido', async () => {
    await preparar({ statusDocumentos: StatusDocumento.LIDO });
    cenario.documentos[0].status = StatusDocumento.ILEGIVEL;

    const resposta = await aprovar(cookieAdmin);

    expect(resposta.status).toBe(422);
    expect(resposta.corpo.error.details).toEqual([
      {
        field: TipoDocumento.CARTAO_CNPJ,
        message: 'Documento ainda não está lido (ILEGIVEL).',
      },
    ]);
  });

  it.each([StatusCadastro.REJEITADO, StatusCadastro.CORRECAO_NECESSARIA, StatusCadastro.RASCUNHO])(
    'recusa com 409 quando o cadastro está %s',
    async (statusCadastro) => {
      await preparar({ statusCadastro });

      const resposta = await aprovar(cookieAdmin);

      expect(resposta.status).toBe(409);
      expect(resposta.corpo.error.code).toBe('TRANSICAO_CADASTRO_INVALIDA');
      expect(http.unitOfWork.empresas.empresas[0].statusCadastro).toBe(statusCadastro);
    },
  );

  it('mantém a aprovação quando a geocodificação falha', async () => {
    http.geocode.mockRejectedValueOnce(new Error('Google indisponível'));

    const resposta = await aprovar(cookieAdmin);

    expect(resposta.status).toBe(200);
    expect(resposta.corpo.geolocalizacao).toBe('PENDENTE');
    expect(http.unitOfWork.empresas.empresas[0].statusCadastro).toBe(StatusCadastro.APROVADO);
    expect(http.unitOfWork.empresas.empresas[0].latitude).toBeNull();
  });

  it('mantém a aprovação quando o e-mail falha', async () => {
    const original = http.email.enviar.bind(http.email);
    http.email.enviar = () => Promise.reject(new Error('provedor fora'));

    try {
      const resposta = await aprovar(cookieAdmin);

      expect(resposta.status).toBe(200);
      expect(http.unitOfWork.empresas.empresas[0].statusCadastro).toBe(StatusCadastro.APROVADO);
      expect(http.unitOfWork.notificacoesCadastro.notificacoes[0].enviadoEm).toBeNull();
    } finally {
      http.email.enviar = original;
    }
  });

  it('responde 404 para cadastro inexistente', async () => {
    expect((await aprovar(cookieAdmin, 'nao-existe')).status).toBe(404);
  });

  it('só ADMIN: 401 sem login e 403 para o MPE (que não pode se auto-aprovar)', async () => {
    expect((await aprovar()).status).toBe(401);

    cenario.usuarioMpe.status = StatusUsuario.ATIVO;
    const cookieMpe = await http.autenticar(cenario.usuarioMpe);

    expect((await aprovar(cookieMpe)).status).toBe(403);
    expect(http.unitOfWork.empresas.empresas[0].statusCadastro).toBe(StatusCadastro.EM_ANALISE);
    expect(http.unitOfWork.decisoes.decisoes).toHaveLength(0);
  });
});
