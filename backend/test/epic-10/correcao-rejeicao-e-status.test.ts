import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';

import { AuditAction } from '../../src/domain/audit/audit-event';
import {
  EscopoSessao,
  StatusCadastro,
  StatusDocumento,
  StatusUsuario,
  TipoDocumento,
} from '../../src/domain/enums';
import {
  criarDocumento,
  semearCadastro,
  type CenarioCadastro,
} from '../../src/testing/builders/cadastro-admin.builder';
import { criarAppAdminHttp, type AppAdminHttp } from './support/admin-http-app';

describe('Épico 10 — correção, rejeição e status do MPE (HTTP)', () => {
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

    cenario = semearCadastro(unitOfWork, opcoes);
    cookieAdmin = await http.autenticar(cenario.admin);
  }

  beforeEach(() => preparar());

  const postar = (acao: string, corpo: unknown, cookie = cookieAdmin, id = cenario.empresa.id) =>
    http.requisitar({
      metodo: 'POST',
      url: `/api/v1/admin/cadastros/${id}/${acao}`,
      cookie,
      corpo,
    });

  const statusMpe = (cookie?: string) =>
    http.requisitar({ metodo: 'GET', url: '/api/v1/mpe/cadastro/status', cookie });

  describe('solicitar correção', () => {
    const corpoValido = {
      tipoDocumento: TipoDocumento.CONTRATO_SOCIAL,
      motivo: 'Falta a última página.',
    };

    it('muda o estado, grava a decisão, audita e notifica o MPE', async () => {
      const resposta = await postar('solicitar-correcao', corpoValido);

      expect(resposta.status).toBe(200);
      expect(resposta.corpo.statusCadastro).toBe(StatusCadastro.CORRECAO_NECESSARIA);
      expect(http.unitOfWork.empresas.empresas[0].statusCadastro).toBe(
        StatusCadastro.CORRECAO_NECESSARIA,
      );
      expect(http.unitOfWork.decisoes.decisoes[0]).toMatchObject({
        tipoDocumento: TipoDocumento.CONTRATO_SOCIAL,
        motivo: 'Falta a última página.',
        autorId: cenario.admin.id,
      });
      expect(http.unitOfWork.auditorias.auditorias[0]).toMatchObject({
        acao: AuditAction.CORRECAO_SOLICITADA,
        motivo: 'Falta a última página.',
      });
      expect(http.email.enviados).toHaveLength(1);
      expect(http.email.enviados[0].texto).toContain('Contrato social');
    });

    it.each([
      ['sem motivo', { tipoDocumento: TipoDocumento.CARTAO_CNPJ }],
      ['motivo em branco', { tipoDocumento: TipoDocumento.CARTAO_CNPJ, motivo: '   ' }],
      ['sem tipo de documento', { motivo: 'Ilegível.' }],
      ['tipo de documento inválido', { tipoDocumento: 'RG', motivo: 'Ilegível.' }],
      ['motivo grande demais', { tipoDocumento: TipoDocumento.CARTAO_CNPJ, motivo: 'x'.repeat(501) }],
      ['campo desconhecido', { ...corpoValido, status: 'APROVADO' }],
    ])('recusa com 400 %s', async (_nome, corpo) => {
      const resposta = await postar('solicitar-correcao', corpo);

      expect(resposta.status).toBe(400);
      expect(http.unitOfWork.decisoes.decisoes).toHaveLength(0);
      expect(http.unitOfWork.empresas.empresas[0].statusCadastro).toBe(StatusCadastro.EM_ANALISE);
    });

    it('não permite decidir duas vezes (409) nem a quem não é ADMIN (403)', async () => {
      expect((await postar('solicitar-correcao', corpoValido)).status).toBe(200);
      expect((await postar('solicitar-correcao', corpoValido)).status).toBe(409);
      expect(http.unitOfWork.decisoes.decisoes).toHaveLength(1);

      await preparar();
      cenario.usuarioMpe.status = StatusUsuario.ATIVO;
      const cookieMpe = await http.autenticar(cenario.usuarioMpe);

      expect((await postar('solicitar-correcao', corpoValido, cookieMpe)).status).toBe(403);
    });
  });

  describe('rejeitar', () => {
    it('rejeita com justificativa, mantém os documentos e notifica', async () => {
      const resposta = await postar('rejeitar', { motivo: 'CNPJ não confere.' });

      expect(resposta.status).toBe(200);
      expect(resposta.corpo.statusCadastro).toBe(StatusCadastro.REJEITADO);
      expect(http.unitOfWork.documentos.documentos).toHaveLength(4);
      expect(http.unitOfWork.documentos.documentos.every((d) => d.atual)).toBe(true);
      expect(http.unitOfWork.auditorias.auditorias[0]).toMatchObject({
        acao: AuditAction.CADASTRO_MPE_REJEITADO,
        motivo: 'CNPJ não confere.',
      });
      expect(http.email.enviados).toHaveLength(1);
      expect(http.email.enviados[0].assunto).toBe('Seu cadastro não foi aprovado');
    });

    it.each([
      ['sem justificativa', {}],
      ['justificativa em branco', { motivo: '  ' }],
      ['campo desconhecido', { motivo: 'ok', apagarDocumentos: true }],
    ])('recusa com 400 %s', async (_nome, corpo) => {
      const resposta = await postar('rejeitar', corpo);

      expect(resposta.status).toBe(400);
      expect(http.unitOfWork.empresas.empresas[0].statusCadastro).toBe(StatusCadastro.EM_ANALISE);
    });

    it('recusa rejeitar um cadastro já aprovado (409)', async () => {
      await preparar({ statusCadastro: StatusCadastro.APROVADO });

      expect((await postar('rejeitar', { motivo: 'Tarde demais.' })).status).toBe(409);
    });

    it('exige ADMIN: 401 sem login', async () => {
      const resposta = await http.requisitar({
        metodo: 'POST',
        url: `/api/v1/admin/cadastros/${cenario.empresa.id}/rejeitar`,
        corpo: { motivo: 'x' },
      });

      expect(resposta.status).toBe(401);
    });
  });

  describe('MPE consulta o status do próprio cadastro', () => {
    it('vê estado, documentos e a correção pedida, sem nada interno', async () => {
      await postar('solicitar-correcao', {
        tipoDocumento: TipoDocumento.DOCUMENTO_SOCIO,
        motivo: 'Documento vencido.',
      });

      cenario.usuarioMpe.status = StatusUsuario.PENDENTE;
      const cookieMpe = await http.autenticar(cenario.usuarioMpe, EscopoSessao.CADASTRO);

      const resposta = await statusMpe(cookieMpe);

      expect(resposta.status).toBe(200);
      expect(resposta.corpo.data).toMatchObject({
        statusCadastro: StatusCadastro.CORRECAO_NECESSARIA,
        motivoRejeicao: null,
        correcoesPendentes: [
          { tipoDocumento: TipoDocumento.DOCUMENTO_SOCIO, motivo: 'Documento vencido.' },
        ],
      });
      expect(resposta.corpo.data.documentos).toHaveLength(1);

      const texto = JSON.stringify(resposta.corpo);

      expect(texto).not.toContain('storageKey');
      expect(texto).not.toContain(cenario.admin.id);
      expect(texto).not.toContain('requestId');
      expect(texto).not.toContain('autorId');
      expect(texto).not.toContain('sha256');
    });

    it.each([
      [StatusDocumento.EM_QUARENTENA, 'EM_PROCESSAMENTO'],
      // Falhou de vez: para a empresa é "envie outro", não "lendo".
      [StatusDocumento.FALHOU, 'ILEGIVEL'],
      [StatusDocumento.ILEGIVEL, 'ILEGIVEL'],
      [null, 'NAO_ENVIADO'],
    ])('traduz o estado interno %s do cartão CNPJ para %s', async (status, esperado) => {
      const docs = http.unitOfWork.documentos.documentos;
      const cartao = docs.findIndex((d) => d.tipo === TipoDocumento.CARTAO_CNPJ);
      if (status) docs[cartao].status = status;
      else docs.splice(cartao, 1);

      cenario.usuarioMpe.status = StatusUsuario.ATIVO;
      const resposta = await statusMpe(await http.autenticar(cenario.usuarioMpe));

      expect(
        resposta.corpo.data.documentos.map((d: { situacao: string }) => d.situacao),
      ).toEqual([esperado]);
    });

    it('mostra a justificativa quando o cadastro foi rejeitado', async () => {
      await postar('rejeitar', { motivo: 'Empresa inativa na Receita.' });

      cenario.usuarioMpe.status = StatusUsuario.ATIVO;
      const resposta = await statusMpe(await http.autenticar(cenario.usuarioMpe));

      expect(resposta.corpo.data).toMatchObject({
        statusCadastro: StatusCadastro.REJEITADO,
        motivoRejeicao: 'Empresa inativa na Receita.',
      });
    });

    it('a correção deixa de ser pendente depois de um novo envio do documento', async () => {
      await postar('solicitar-correcao', {
        tipoDocumento: TipoDocumento.CARTAO_CNPJ,
        motivo: 'Foto torta.',
      });

      http.unitOfWork.documentos.documentos.push(
        criarDocumento(cenario.empresa.id, TipoDocumento.CARTAO_CNPJ, {
          versao: 2,
          criadoEm: new Date(Date.now() + 60_000),
        }),
      );

      cenario.usuarioMpe.status = StatusUsuario.ATIVO;
      const resposta = await statusMpe(await http.autenticar(cenario.usuarioMpe));

      expect(resposta.corpo.data.correcoesPendentes).toEqual([]);
    });

    it('cada MPE enxerga apenas o próprio cadastro', async () => {
      const outro = semearCadastro(http.unitOfWork, {
        statusCadastro: StatusCadastro.REJEITADO,
        statusUsuario: StatusUsuario.ATIVO,
      });

      const resposta = await statusMpe(await http.autenticar(outro.usuarioMpe));

      expect(resposta.corpo.data.statusCadastro).toBe(StatusCadastro.REJEITADO);
    });

    it('ADMIN não usa a rota do MPE (403) e sem login é 401', async () => {
      expect((await statusMpe()).status).toBe(401);
      expect((await statusMpe(cookieAdmin)).status).toBe(403);
    });

    it('o MPE não alcança nenhuma rota administrativa', async () => {
      cenario.usuarioMpe.status = StatusUsuario.ATIVO;
      const cookieMpe = await http.autenticar(cenario.usuarioMpe);

      for (const rota of [
        `/api/v1/admin/cadastros/${cenario.empresa.id}`,
        '/api/v1/admin/cadastros/pendentes',
        '/api/v1/admin/cadastros',
      ]) {
        const resposta = await http.requisitar({ metodo: 'GET', url: rota, cookie: cookieMpe });

        expect(resposta.status).toBe(403);
      }
    });
  });
});
