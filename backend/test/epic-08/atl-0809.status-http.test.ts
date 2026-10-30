import fastifyCookie from '@fastify/cookie';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { APP_FILTER } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { PinoLogger } from 'nestjs-pino';

import {
  ACCESS_TOKEN_VERIFIER,
  DOCUMENTO_OWNERSHIP_READER,
  EMPRESA_OWNERSHIP_READER,
  UNIT_OF_WORK,
} from '../../src/application/auth/auth.tokens';
import type { AccessTokenVerifier, VerifiedAccessTokenPayload } from '../../src/application/auth/ports/access-token-verifier';
import { DocumentoFileTypeService } from '../../src/application/documentos/services/documento-file-type.service';
import { ConsultarProcessamentoDocumentoUseCase } from '../../src/application/documentos/use-cases/consultar-processamento-documento.use-case';
import { GerarUrlAssinadaDocumentoUseCase } from '../../src/application/documentos/use-cases/gerar-url-assinada-documento.use-case';
import { ReceberDocumentoUseCase } from '../../src/application/documentos/use-cases/receber-documento.use-case';
import { montarJobIdDocumento } from '../../src/application/documentos/processamento/job-id';
import { configureApiVersioning } from '../../src/common/http/api-versioning';
import { GlobalExceptionFilter } from '../../src/common/filters/global-exception.filter';
import {
  EscopoSessao,
  Perfil,
  StatusCadastro,
  StatusDocumento,
  StatusUsuario,
  TipoDocumento,
} from '../../src/domain/enums';
import { DocumentoOwnershipReader } from '../../src/infrastructure/auth/ownership/documento-ownership-reader';
import { EmpresaOwnershipReader } from '../../src/infrastructure/auth/ownership/empresa-ownership-reader';
import { DocumentosController } from '../../src/presentation/documentos/documentos.controller';
import { FakeUnitOfWork } from '../../src/testing/fakes/fake-unit-of-work';

/**
 * Consulta de status pelo HTTP, com AuthGuard, RolesGuard e OwnershipGuard
 * reais. Só o banco (fakes em memória) e a verificação do JWT são substituídos.
 */
describe('ATL-0809 — GET /api/v1/mpe/documentos/:id/processamento', () => {
  let app: NestFastifyApplication;
  const unitOfWork = new FakeUnitOfWork();
  const tokens = new Map<string, VerifiedAccessTokenPayload>();

  const ids = {} as {
    docA: string;
    docB: string;
    docObsoleto: string;
  };

  async function criarUsuario(
    sufixo: string,
    perfil: Perfil,
    status = StatusUsuario.ATIVO,
  ) {
    return unitOfWork.usuarios.criar({
      nome: `Usuario ${sufixo}`,
      email: `${sufixo}@teste.local`,
      emailNormalizado: `${sufixo}@teste.local`,
      senhaHash: 'hash',
      perfil,
      status,
    });
  }

  async function logar(
    token: string,
    usuarioId: string,
    perfil: Perfil,
    escopo?: EscopoSessao,
  ) {
    const sessao = await unitOfWork.sessoes.criar({
      usuarioId,
      refreshTokenHash: `hash-${token}`,
      expiraEm: new Date(Date.now() + 3_600_000),
    });

    tokens.set(token, {
      sub: usuarioId,
      perfil,
      sid: sessao.id,
      ...(escopo ? { escopo } : {}),
    });
  }

  async function criarEmpresaComDocumento(
    sufixo: string,
    cnpj: string,
    usuarioId: string,
  ) {
    const empresa = await unitOfWork.empresas.criar({
      usuarioId,
      cnpj,
      razaoSocial: `Empresa ${sufixo}`,
      nomeFantasia: `Empresa ${sufixo}`,
      situacaoCadastral: 'Ativa',
      cep: '60000000',
      logradouro: 'Rua Teste',
      numero: '100',
      bairro: 'Centro',
      municipio: 'Fortaleza',
      uf: 'CE',
      statusCadastro: StatusCadastro.PROCESSANDO,
    });

    const documento = await unitOfWork.documentos.criar({
      empresaId: empresa.id,
      tipo: TipoDocumento.CARTAO_CNPJ,
      storageKey: `quarantine/segredo-${sufixo}`,
      nomeOriginal: 'arquivo.pdf',
      mimeType: 'application/pdf',
      tamanhoBytes: 10,
      sha256: 'a'.repeat(64),
      versao: 1,
      atual: true,
    });

    await unitOfWork.documentos.atualizarStatus(documento.id, StatusDocumento.EXTRAINDO_TEXTO);
    await unitOfWork.processamentos.criar({
      documentoId: documento.id,
      versao: 1,
      jobId: montarJobIdDocumento(documento.id, 1),
    });
    await unitOfWork.processamentos.registrarTentativa(documento.id, 2, new Date('2026-10-30T12:00:00Z'));

    return { empresa, documento };
  }

  beforeAll(async () => {
    const mpeA = await criarUsuario('mpe-a', Perfil.MPE);
    const mpeB = await criarUsuario('mpe-b', Perfil.MPE);
    const mpeCadastro = await criarUsuario('mpe-cadastro', Perfil.MPE, StatusUsuario.PENDENTE);
    const admin = await criarUsuario('admin', Perfil.ADMIN);
    const gestor = await criarUsuario('gestor', Perfil.GESTOR);
    const cadastrado = await criarUsuario('cadastrado', Perfil.CADASTRADO);

    const a = await criarEmpresaComDocumento('a', '11222333000181', mpeA.id);
    const b = await criarEmpresaComDocumento('b', '22333444000172', mpeB.id);
    const c = await criarEmpresaComDocumento('c', '33444555000163', mpeCadastro.id);

    // versão 1 substituída por uma versão 2 da empresa A
    const v2 = await unitOfWork.documentos.criar({
      empresaId: a.empresa.id,
      tipo: TipoDocumento.CONTRATO_SOCIAL,
      storageKey: 'quarantine/segredo-a-v2',
      nomeOriginal: 'contrato.pdf',
      mimeType: 'application/pdf',
      tamanhoBytes: 10,
      sha256: 'b'.repeat(64),
      versao: 1,
      atual: false,
    });

    ids.docA = a.documento.id;
    ids.docB = b.documento.id;
    ids.docObsoleto = v2.id;

    await logar('tok-mpe-a', mpeA.id, Perfil.MPE);
    await logar('tok-mpe-b', mpeB.id, Perfil.MPE);
    await logar('tok-admin', admin.id, Perfil.ADMIN);
    await logar('tok-gestor', gestor.id, Perfil.GESTOR);
    await logar('tok-cadastrado', cadastrado.id, Perfil.CADASTRADO);
    await logar('tok-cadastro-limitado', mpeCadastro.id, Perfil.MPE, EscopoSessao.CADASTRO);
    void c;

    const verificador: AccessTokenVerifier = {
      verificar: async (token) => {
        const payload = tokens.get(token);

        if (!payload) {
          throw new Error('token inválido');
        }

        return payload;
      },
    };

    const modulo = await Test.createTestingModule({
      controllers: [DocumentosController],
      providers: [
        { provide: UNIT_OF_WORK, useValue: unitOfWork },
        { provide: ACCESS_TOKEN_VERIFIER, useValue: verificador },
        { provide: EMPRESA_OWNERSHIP_READER, useClass: EmpresaOwnershipReader },
        { provide: DOCUMENTO_OWNERSHIP_READER, useClass: DocumentoOwnershipReader },
        { provide: PinoLogger, useValue: { error: jest.fn() } },
        { provide: APP_FILTER, useClass: GlobalExceptionFilter },
        DocumentoFileTypeService,
        ConsultarProcessamentoDocumentoUseCase,
        { provide: GerarUrlAssinadaDocumentoUseCase, useValue: {} },
        { provide: ReceberDocumentoUseCase, useValue: {} },
      ],
    }).compile();

    app = modulo.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.register(fastifyCookie);
    configureApiVersioning(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  const consultar = (id: string, token?: string) =>
    app.inject({
      method: 'GET',
      url: `/api/v1/mpe/documentos/${id}/processamento`,
      ...(token ? { cookies: { access_token: token } } : {}),
    });

  it('usuário autorizado consulta o status do próprio documento', async () => {
    const resposta = await consultar(ids.docA, 'tok-mpe-a');

    expect(resposta.statusCode).toBe(200);
    expect(resposta.json()).toEqual({
      documentoId: ids.docA,
      tipo: 'CARTAO_CNPJ',
      versao: 1,
      atual: true,
      status: 'EXTRAINDO_TEXTO',
      iniciadoEm: '2026-10-30T12:00:00.000Z',
      concluidoEm: null,
      mensagemErro: null,
    });
  });

  it('a resposta não expõe detalhes internos (job, tentativas, chave de armazenamento)', async () => {
    const texto = (await consultar(ids.docA, 'tok-mpe-a')).body;

    for (const proibido of ['jobId', 'documento:', 'tentativas', 'storageKey', 'quarantine', 'segredo', 'sha256', 'empresaId']) {
      expect(texto).not.toContain(proibido);
    }
  });

  it('sem login responde 401', async () => {
    expect((await consultar(ids.docA)).statusCode).toBe(401);
  });

  it('token inválido responde 401', async () => {
    expect((await consultar(ids.docA, 'token-falso')).statusCode).toBe(401);
  });

  it('usuário de outra empresa não consulta (403)', async () => {
    const resposta = await consultar(ids.docB, 'tok-mpe-a');

    expect(resposta.statusCode).toBe(403);
    expect(resposta.body).not.toContain('EXTRAINDO_TEXTO');
  });

  it('o acesso entre empresas é negado nos dois sentidos', async () => {
    expect((await consultar(ids.docA, 'tok-mpe-b')).statusCode).toBe(403);
    expect((await consultar(ids.docB, 'tok-mpe-b')).statusCode).toBe(200);
  });

  it('perfil sem relação com documentos (CADASTRADO) é barrado', async () => {
    expect((await consultar(ids.docA, 'tok-cadastrado')).statusCode).toBe(403);
  });

  it.each(['tok-admin', 'tok-gestor'])('%s consulta qualquer empresa', async (token) => {
    expect((await consultar(ids.docA, token)).statusCode).toBe(200);
    expect((await consultar(ids.docB, token)).statusCode).toBe(200);
  });

  it('ADMIN recebe 404 para documento que não existe', async () => {
    const resposta = await consultar('nao-existe', 'tok-admin');

    expect(resposta.statusCode).toBe(404);
    expect(resposta.json().error.code).toBe('DOCUMENTO_NAO_ENCONTRADO');
  });

  it('MPE não descobre se um documento alheio existe: inexistente e alheio dão a mesma resposta', async () => {
    const inexistente = await consultar('nao-existe', 'tok-mpe-a');
    const alheio = await consultar(ids.docB, 'tok-mpe-a');

    expect(inexistente.statusCode).toBe(403);
    expect(alheio.statusCode).toBe(inexistente.statusCode);
  });

  it('a sessão limitada do cadastro consegue acompanhar o próprio documento', async () => {
    const proprios = await unitOfWork.documentos.listarPorEmpresa(
      (await unitOfWork.empresas.buscarPorUsuarioId(tokens.get('tok-cadastro-limitado')!.sub))!.id,
    );

    const resposta = await consultar(proprios[0]!.id, 'tok-cadastro-limitado');

    expect(resposta.statusCode).toBe(200);
  });

  it('informa quando a versão consultada já foi substituída', async () => {
    const resposta = await consultar(ids.docObsoleto, 'tok-mpe-a');

    expect(resposta.statusCode).toBe(200);
    expect(resposta.json().atual).toBe(false);
  });

  it('mostra a mensagem segura quando o documento falhou, sem o código interno', async () => {
    await unitOfWork.documentos.atualizarStatus(ids.docA, StatusDocumento.FALHOU);
    // Mesma ordem do orquestrador: concluir limpa a falha, depois ela é registrada.
    await unitOfWork.processamentos.concluir(ids.docA, new Date('2026-10-30T12:05:00Z'));
    await unitOfWork.processamentos.registrarFalha(ids.docA, { tipo: 'DEFINITIVA', codigo: 'PDF_INVALIDO' });

    const resposta = await consultar(ids.docA, 'tok-mpe-a');

    expect(resposta.json()).toEqual(
      expect.objectContaining({
        status: 'FALHOU',
        concluidoEm: '2026-10-30T12:05:00.000Z',
        mensagemErro: expect.stringContaining('PDF'),
      }),
    );
    expect(resposta.body).not.toContain('PDF_INVALIDO');
  });
});
