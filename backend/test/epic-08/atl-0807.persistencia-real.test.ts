import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';

import { FalhaProcessamentoDocumento } from '../../src/application/documentos/errors/documento-processamento.errors';
import type { DocumentStoragePort } from '../../src/application/documentos/ports/document-storage.port';
import type { FilaProcessamentoDocumentoPort } from '../../src/application/documentos/ports/fila-processamento-documento.port';
import type { OcrProvider } from '../../src/application/documentos/ports/ocr-provider';
import { montarJobIdDocumento } from '../../src/application/documentos/processamento/job-id';
import { DocumentoConfiancaService } from '../../src/application/documentos/services/documento-confianca.service';
import { DocumentoHashService } from '../../src/application/documentos/services/documento-hash.service';
import { DocumentoLegibilidadeService } from '../../src/application/documentos/services/documento-legibilidade.service';
import { DocumentoPaginaOcrService } from '../../src/application/documentos/services/documento-pagina-ocr.service';
import { DocumentoPdfService } from '../../src/application/documentos/services/documento-pdf.service';
import { DocumentoPreparadorImagemService } from '../../src/application/documentos/services/documento-preparador-imagem.service';
import { DocumentoRenderizadorPdfService } from '../../src/application/documentos/services/documento-renderizador-pdf.service';
import { DocumentoTextoPdfService } from '../../src/application/documentos/services/documento-texto-pdf.service';
import { DocumentoTimeoutService } from '../../src/application/documentos/services/documento-timeout.service';
import { ProcessarDocumentoUseCase } from '../../src/application/documentos/use-cases/processar-documento.use-case';
import { ReceberDocumentoUseCase } from '../../src/application/documentos/use-cases/receber-documento.use-case';
import { ReenfileirarProcessamentosPendentesUseCase } from '../../src/application/documentos/use-cases/reenfileirar-processamentos-pendentes.use-case';
import {
  Perfil,
  StatusCadastro,
  StatusDocumento,
  StatusUsuario,
  TipoDocumento,
} from '../../src/domain/enums';
import { RegistroDuplicadoError } from '../../src/domain/errors/persistence.errors';
import { PrismaService } from '../../src/infrastructure/database/prisma/prisma.service';
import { PrismaUnitOfWork } from '../../src/infrastructure/database/prisma/prisma-unit-of-work';
import { FakeDocumentScanner } from '../../src/testing/fakes/fake-document-scanner';

/**
 * Persistência com Prisma e PostgreSQL de verdade: transação, rollback,
 * restrições únicas e concorrência. Só roda com um banco descartável LOCAL:
 *
 *   docker run -d --name atlas-pg-teste -p 5433:5432 \
 *     -e POSTGRES_PASSWORD=teste -e POSTGRES_DB=atlas_teste postgres:17-alpine
 *   (aplicar o schema; ver backend/docs/epico-08-processamento-assincrono.md)
 *   DATABASE_TEST_URL=postgresql://postgres:teste@127.0.0.1:5433/atlas_teste npm test -- atl-0807
 *
 * O teste apaga todos os dados do banco apontado; por isso recusa qualquer
 * host que não seja local.
 */
const DATABASE_TEST_URL = process.env.DATABASE_TEST_URL;
const descreverComBanco = DATABASE_TEST_URL ? describe : describe.skip;

const hash = new DocumentoHashService();
let contador = 0;

function cnpjUnico(): string {
  contador += 1;

  return `${String(Date.now()).slice(-8)}${String(contador).padStart(6, '0')}`;
}

descreverComBanco('ATL-0807 — persistência real (PostgreSQL)', () => {
  let prisma: PrismaService;
  let unitOfWork: PrismaUnitOfWork;

  beforeAll(async () => {
    const host = new URL(DATABASE_TEST_URL!).hostname;

    if (host !== '127.0.0.1' && host !== 'localhost') {
      throw new Error('DATABASE_TEST_URL deve apontar para um banco local descartável.');
    }

    // O PrismaService lê DATABASE_URL: aponta para o banco de teste antes de criá-lo.
    process.env.DATABASE_URL = DATABASE_TEST_URL;

    prisma = new PrismaService();
    await prisma.$connect();
    unitOfWork = new PrismaUnitOfWork(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe('TRUNCATE "Usuario" CASCADE');
  });

  async function criarEmpresa(statusCadastro = StatusCadastro.PROCESSANDO) {
    return unitOfWork.executar(async (repos) => {
      const n = ++contador;

      const usuario = await repos.usuarios.criar({
        nome: `Usuario ${n}`,
        email: `u${n}@teste.local`,
        emailNormalizado: `u${n}@teste.local`,
        senhaHash: 'hash',
        perfil: Perfil.MPE,
        status: StatusUsuario.ATIVO,
      });

      const empresa = await repos.empresas.criar({
        usuarioId: usuario.id,
        cnpj: cnpjUnico(),
        razaoSocial: `Empresa ${n}`,
        nomeFantasia: `Empresa ${n}`,
        situacaoCadastral: 'Ativa',
        cep: '60000000',
        logradouro: 'Rua Teste',
        numero: '100',
        bairro: 'Centro',
        municipio: 'Fortaleza',
        uf: 'CE',
        statusCadastro,
      });

      return { usuario, empresa };
    });
  }

  async function criarDocumentoEmQuarentena(
    empresaId: string,
    opcoes: { conteudo?: Buffer; mimeType?: string; versao?: number; tipo?: TipoDocumento } = {},
  ) {
    const conteudo = opcoes.conteudo ?? Buffer.from('conteudo-do-arquivo');
    const versao = opcoes.versao ?? 1;

    const documento = await unitOfWork.executar(async (repos) => {
      const criado = await repos.documentos.criar({
        empresaId,
        tipo: opcoes.tipo ?? TipoDocumento.CARTAO_CNPJ,
        storageKey: `quarantine/${++contador}-${Date.now()}`,
        nomeOriginal: 'arquivo',
        mimeType: opcoes.mimeType ?? 'application/pdf',
        tamanhoBytes: conteudo.length,
        sha256: hash.calcularSha256(conteudo),
        versao,
        atual: true,
      });

      const emQuarentena = await repos.documentos.atualizarStatus(
        criado.id,
        StatusDocumento.EM_QUARENTENA,
      );

      await repos.processamentos.criar({
        documentoId: criado.id,
        versao,
        jobId: montarJobIdDocumento(criado.id, versao),
      });

      return emQuarentena;
    });

    return { documento, conteudo };
  }

  function criarProcessador(
    conteudo: Buffer,
    opcoes: {
      paginasPdf?: string[];
      ocr?: OcrProvider['extrair'];
      seguro?: boolean;
    } = {},
  ) {
    const storage: DocumentStoragePort = {
      uploadPrivado: jest.fn<DocumentStoragePort['uploadPrivado']>(),
      uploadQuarentena: jest.fn<DocumentStoragePort['uploadQuarentena']>(),
      promoverQuarentena: jest.fn<DocumentStoragePort['promoverQuarentena']>().mockResolvedValue(undefined),
      gerarUrlAssinada: jest.fn<DocumentStoragePort['gerarUrlAssinada']>(),
      baixar: jest.fn<DocumentStoragePort['baixar']>().mockResolvedValue(conteudo),
    };

    const paginasPdf = opcoes.paginasPdf ?? ['Texto nativo da pagina um'];

    const textoPdf = {
      extrair: jest.fn<DocumentoTextoPdfService['extrair']>().mockResolvedValue({
        paginas: paginasPdf,
        texto: paginasPdf.join('\n'),
        quantidadePaginas: paginasPdf.length,
      }),
    };

    const renderizador = {
      renderizar: jest
        .fn<DocumentoRenderizadorPdfService['renderizar']>()
        .mockImplementation(async (_buffer, numeroPagina) => ({
          numeroPagina,
          buffer: Buffer.from(`pagina-${numeroPagina}`),
          largura: 1,
          altura: 1,
        })),
    };

    const preparador = {
      preparar: jest.fn<DocumentoPreparadorImagemService['preparar']>().mockImplementation(async (b) => b),
    };

    const ocr = {
      extrair: jest
        .fn<OcrProvider['extrair']>()
        .mockImplementation(opcoes.ocr ?? (async () => ({ texto: 'texto por ocr', confianca: 0.9 }))),
    };

    const useCase = new ProcessarDocumentoUseCase(
      unitOfWork,
      storage,
      new FakeDocumentScanner({ seguro: opcoes.seguro ?? true }),
      ocr,
      { timeoutMs: 5_000, tamanhoMaximoBytes: 10 * 1024 * 1024 },
      hash,
      textoPdf as unknown as DocumentoTextoPdfService,
      new DocumentoPaginaOcrService(),
      renderizador as unknown as DocumentoRenderizadorPdfService,
      preparador as unknown as DocumentoPreparadorImagemService,
      new DocumentoConfiancaService(),
      new DocumentoLegibilidadeService(),
      new DocumentoTimeoutService(),
    );

    return { useCase, storage, ocr, renderizador };
  }

  const entrada = (documentoId: string, extra: Record<string, unknown> = {}) => ({
    documentoId,
    versao: 1,
    jobId: montarJobIdDocumento(documentoId, 1),
    tentativa: 1,
    maxTentativas: 3,
    requestId: 'req-12345678',
    ...extra,
  });

  describe('recebimento do upload', () => {
    function criarReceber(fila: FilaProcessamentoDocumentoPort) {
      const storage: DocumentStoragePort = {
        uploadPrivado: jest.fn<DocumentStoragePort['uploadPrivado']>(),
        uploadQuarentena: jest
          .fn<DocumentStoragePort['uploadQuarentena']>()
          .mockImplementation(async () => ({ storageKey: `quarantine/${++contador}-${Date.now()}` })),
        promoverQuarentena: jest.fn<DocumentStoragePort['promoverQuarentena']>(),
        gerarUrlAssinada: jest.fn<DocumentStoragePort['gerarUrlAssinada']>(),
        baixar: jest.fn<DocumentStoragePort['baixar']>(),
      };

      const pdf = { validar: jest.fn<DocumentoPdfService['validar']>().mockResolvedValue(1) };

      return new ReceberDocumentoUseCase(
        unitOfWork,
        storage,
        fila,
        hash,
        pdf as unknown as DocumentoPdfService,
      );
    }

    const entradaUpload = (usuarioId: string) => ({
      usuarioId,
      tipo: TipoDocumento.CARTAO_CNPJ,
      nomeOriginal: 'cartao.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.7 conteudo'),
      requestId: 'req-12345678',
    });

    it('grava o documento e o processamento juntos e marca como enfileirado', async () => {
      const { usuario } = await criarEmpresa();
      const fila = { enfileirar: jest.fn<FilaProcessamentoDocumentoPort['enfileirar']>().mockResolvedValue(undefined) };

      const saida = await criarReceber(fila).executar(entradaUpload(usuario.id));

      const documento = await prisma.documento.findUniqueOrThrow({
        where: { id: saida.documentoId },
        include: { processamento: true },
      });

      expect(documento.status).toBe('EM_QUARENTENA');
      expect(documento.processamento?.jobId).toBe(`documento:${saida.documentoId}:v1`);
      expect(documento.processamento?.enfileiradoEm).toBeInstanceOf(Date);
    });

    it('com a fila indisponível o documento fica salvo e pendente; o reenfileirador publica depois', async () => {
      const { usuario } = await criarEmpresa();
      const fora = {
        enfileirar: jest
          .fn<FilaProcessamentoDocumentoPort['enfileirar']>()
          .mockRejectedValue(new Error('Redis fora')),
      };

      const saida = await criarReceber(fora).executar(entradaUpload(usuario.id));

      const salvo = await prisma.processamentoDocumento.findUniqueOrThrow({
        where: { documentoId: saida.documentoId },
      });
      expect(salvo.enfileiradoEm).toBeNull();

      // Ainda recente: o relay espera para não competir com o upload.
      const publicar = { enfileirar: jest.fn<FilaProcessamentoDocumentoPort['enfileirar']>().mockResolvedValue(undefined) };
      const relay = new ReenfileirarProcessamentosPendentesUseCase(unitOfWork, publicar);

      expect(await relay.executar(new Date())).toBe(0);

      const depois = new Date(Date.now() + 60_000);
      expect(await relay.executar(depois)).toBe(1);
      expect(publicar.enfileirar).toHaveBeenCalledWith({ documentoId: saida.documentoId, versao: 1 });

      const publicado = await prisma.processamentoDocumento.findUniqueOrThrow({
        where: { documentoId: saida.documentoId },
      });
      expect(publicado.enfileiradoEm).toBeInstanceOf(Date);
    });

    it('um segundo envio vira a versão 2 e a versão 1 deixa de ser a atual', async () => {
      const { usuario, empresa } = await criarEmpresa();
      const fila = { enfileirar: jest.fn<FilaProcessamentoDocumentoPort['enfileirar']>().mockResolvedValue(undefined) };
      const receber = criarReceber(fila);

      const v1 = await receber.executar(entradaUpload(usuario.id));
      const v2 = await receber.executar(entradaUpload(usuario.id));

      expect(v2.versao).toBe(2);

      const documentos = await prisma.documento.findMany({
        where: { empresaId: empresa.id },
        orderBy: { versao: 'asc' },
      });
      expect(documentos.map((d) => [d.versao, d.atual])).toEqual([
        [1, false],
        [2, true],
      ]);
      expect(documentos[0]?.id).toBe(v1.documentoId);
      expect(await prisma.processamentoDocumento.count()).toBe(2);
    });

    it('dois envios simultâneos nunca duplicam versão nem deixam duas versões atuais', async () => {
      const { usuario, empresa } = await criarEmpresa();
      const fila = { enfileirar: jest.fn<FilaProcessamentoDocumentoPort['enfileirar']>().mockResolvedValue(undefined) };
      const receber = criarReceber(fila);

      await receber.executar(entradaUpload(usuario.id)); // v1

      const resultados = await Promise.allSettled([
        receber.executar(entradaUpload(usuario.id)),
        receber.executar(entradaUpload(usuario.id)),
      ]);

      // Duas formas legítimas: as transações se serializam (versões 2 e 3) ou
      // colidem na restrição única e a perdedora recebe 409. Nunca um estado ruim.
      const aceitos = resultados.filter((r) => r.status === 'fulfilled');
      const recusados = resultados.filter((r) => r.status === 'rejected');

      expect(aceitos.length).toBeGreaterThanOrEqual(1);

      for (const recusado of recusados) {
        expect((recusado as PromiseRejectedResult).reason).toMatchObject({ statusCode: 409 });
      }

      const versoes = await prisma.documento.findMany({
        where: { empresaId: empresa.id, tipo: TipoDocumento.CARTAO_CNPJ },
        select: { versao: true, atual: true },
        orderBy: { versao: 'asc' },
      });

      // sem versão repetida, numeração contínua e exatamente uma versão atual (a mais nova)
      expect(versoes.map((v) => v.versao)).toEqual(
        Array.from({ length: versoes.length }, (_, i) => i + 1),
      );
      expect(versoes.filter((v) => v.atual)).toHaveLength(1);
      expect(versoes[versoes.length - 1]?.atual).toBe(true);
      expect(await prisma.processamentoDocumento.count()).toBe(versoes.length);
    });
  });

  describe('restrições únicas (idempotência no banco)', () => {
    it('criar o processamento duas vezes para o mesmo documento mantém um só registro', async () => {
      const { empresa } = await criarEmpresa();
      const { documento } = await criarDocumentoEmQuarentena(empresa.id);

      await unitOfWork.executar((repos) =>
        repos.processamentos.criar({
          documentoId: documento.id,
          versao: 1,
          jobId: montarJobIdDocumento(documento.id, 1),
        }),
      );

      expect(await prisma.processamentoDocumento.count()).toBe(1);
    });

    it('o jobId é único: dois documentos não podem compartilhar o mesmo job', async () => {
      const { empresa } = await criarEmpresa();
      const a = await criarDocumentoEmQuarentena(empresa.id, { tipo: TipoDocumento.CARTAO_CNPJ });
      const b = await criarDocumentoEmQuarentena(empresa.id, { tipo: TipoDocumento.CONTRATO_SOCIAL });

      await expect(
        unitOfWork.executar((repos) =>
          repos.processamentos.criar({
            documentoId: b.documento.id,
            versao: 1,
            jobId: montarJobIdDocumento(a.documento.id, 1),
          }),
        ),
      ).resolves.toBeDefined(); // b já tem processamento: o upsert devolve o existente

      const duplicado = await prisma.processamentoDocumento
        .update({
          where: { documentoId: b.documento.id },
          data: { jobId: montarJobIdDocumento(a.documento.id, 1) },
        })
        .catch((e: unknown) => e);

      expect(duplicado).toBeInstanceOf(Error);
    });
  });

  describe('processamento', () => {
    it('PDF digital: persiste o texto, a análise e conclui o processamento', async () => {
      const { empresa } = await criarEmpresa();
      const { documento, conteudo } = await criarDocumentoEmQuarentena(empresa.id);
      const { useCase, ocr } = criarProcessador(conteudo, { paginasPdf: ['Pagina um', 'Pagina dois'] });

      const resultado = await useCase.executar(entrada(documento.id));

      expect(resultado).toEqual({ resultado: 'CONCLUIDO', status: StatusDocumento.LIDO });
      expect(ocr.extrair).not.toHaveBeenCalled();

      const salvo = await prisma.documento.findUniqueOrThrow({
        where: { id: documento.id },
        include: {
          analise: true,
          processamento: { include: { paginas: { orderBy: { numeroPagina: 'asc' } } } },
        },
      });

      expect(salvo.status).toBe('LIDO');
      expect(salvo.storageKey).toBe(`documentos/${empresa.id}/${documento.id}-v1`);
      expect(salvo.analise?.provedor).toBe('pdfjs');
      expect(salvo.analise?.confiancaGeral).toBeNull();
      expect(salvo.processamento?.concluidoEm).toBeInstanceOf(Date);
      expect(salvo.processamento?.tentativas).toBe(1);
      expect(salvo.processamento?.paginas.map((p) => [p.numeroPagina, p.origem, p.texto])).toEqual([
        [1, 'TEXTO_NATIVO', 'Pagina um'],
        [2, 'TEXTO_NATIVO', 'Pagina dois'],
      ]);
    });

    it('PDF escaneado: grava a confiança por página (JSON) e a geral (média)', async () => {
      const { empresa } = await criarEmpresa();
      const { documento, conteudo } = await criarDocumentoEmQuarentena(empresa.id);
      const confiancas = [0.8, 0.6];
      const { useCase } = criarProcessador(conteudo, {
        paginasPdf: ['Texto nativo', '', ''],
        ocr: async () => ({ texto: 'lido', confianca: confiancas.shift() ?? 0 }),
      });

      await useCase.executar(entrada(documento.id));

      const analise = await prisma.analiseDocumento.findUniqueOrThrow({ where: { documentoId: documento.id } });

      expect(analise.provedor).toBe('pdfjs+ocr');
      expect(analise.confiancaPorPagina).toEqual([
        { numeroPagina: 2, confianca: 0.8 },
        { numeroPagina: 3, confianca: 0.6 },
      ]);
      expect(analise.confiancaGeral).toBeCloseTo(0.7);

      const paginas = await prisma.paginaProcessamentoDocumento.findMany({ orderBy: { numeroPagina: 'asc' } });
      expect(paginas.map((p) => [p.numeroPagina, p.origem, p.confianca])).toEqual([
        [1, 'TEXTO_NATIVO', null],
        [2, 'OCR', 0.8],
        [3, 'OCR', 0.6],
      ]);
    });

    it('executar o mesmo job de novo não duplica análise, páginas nem processamento', async () => {
      const { empresa } = await criarEmpresa();
      const { documento, conteudo } = await criarDocumentoEmQuarentena(empresa.id);
      const { useCase } = criarProcessador(conteudo, { paginasPdf: ['a', 'b', 'c'] });

      await useCase.executar(entrada(documento.id));
      const segunda = await useCase.executar(entrada(documento.id));

      expect(segunda).toEqual({ resultado: 'IGNORADO', motivo: 'JA_CONCLUIDO' });
      expect(await prisma.analiseDocumento.count()).toBe(1);
      expect(await prisma.paginaProcessamentoDocumento.count()).toBe(3);
      expect(await prisma.processamentoDocumento.count()).toBe(1);
    });

    it('duas execuções simultâneas do mesmo job gravam o resultado uma única vez', async () => {
      const { empresa } = await criarEmpresa();
      const { documento, conteudo } = await criarDocumentoEmQuarentena(empresa.id, { mimeType: 'image/png' });
      const lenta = async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));

        return { texto: 'lido', confianca: 0.9 };
      };
      const a = criarProcessador(conteudo, { ocr: lenta });
      const b = criarProcessador(conteudo, { ocr: lenta });

      const resultados = await Promise.all([
        a.useCase.executar(entrada(documento.id)),
        b.useCase.executar(entrada(documento.id)),
      ]);

      expect(resultados.filter((r) => r.resultado === 'CONCLUIDO')).toHaveLength(1);
      expect(resultados.filter((r) => r.resultado === 'DESCARTADO')).toHaveLength(1);
      expect(await prisma.analiseDocumento.count()).toBe(1);
      expect(await prisma.paginaProcessamentoDocumento.count()).toBe(1);
      expect((await prisma.documento.findUniqueOrThrow({ where: { id: documento.id } })).status).toBe('LIDO');
    });

    it('descarta o resultado se uma versão nova substituiu o documento durante o OCR', async () => {
      const { empresa } = await criarEmpresa();
      const { documento, conteudo } = await criarDocumentoEmQuarentena(empresa.id, { mimeType: 'image/png' });
      const { useCase } = criarProcessador(conteudo, {
        ocr: async () => {
          // Chega a versão 2 enquanto a versão 1 ainda está no OCR.
          await unitOfWork.executar(async (repos) => {
            await repos.documentos.marcarComoNaoAtual(documento.id);
            await repos.documentos.criar({
              empresaId: empresa.id,
              tipo: TipoDocumento.CARTAO_CNPJ,
              storageKey: `quarantine/v2-${Date.now()}`,
              nomeOriginal: 'v2',
              mimeType: 'image/png',
              tamanhoBytes: 1,
              sha256: 'b'.repeat(64),
              versao: 2,
              atual: true,
            });
          });

          return { texto: 'texto da versão antiga', confianca: 0.9 };
        },
      });

      const resultado = await useCase.executar(entrada(documento.id));

      expect(resultado).toEqual({ resultado: 'DESCARTADO' });
      expect(await prisma.analiseDocumento.count()).toBe(0);
      expect(await prisma.paginaProcessamentoDocumento.count()).toBe(0);
      expect((await prisma.documento.findUniqueOrThrow({ where: { id: documento.id } })).status).toBe(
        'EXTRAINDO_TEXTO',
      );
    });

    it('rollback real: se a gravação falha no meio, nada fica gravado (nem estado, nem análise, nem cadastro)', async () => {
      const { empresa } = await criarEmpresa(StatusCadastro.PROCESSANDO);
      const { documento, conteudo } = await criarDocumentoEmQuarentena(empresa.id, { mimeType: 'image/png' });
      const { useCase } = criarProcessador(conteudo, {
        ocr: async () => ({ texto: '   ', confianca: 0.1 }), // ilegível: vai mexer no cadastro e na auditoria
      });

      // requestId maior que a coluna (VARCHAR(100)) faz o INSERT da auditoria falhar
      // depois de status, análise e páginas já terem sido escritos na transação.
      const erro = await useCase
        .executar(entrada(documento.id, { requestId: 'r'.repeat(150) }))
        .catch((e: unknown) => e);

      expect(erro).toBeInstanceOf(FalhaProcessamentoDocumento);
      expect((erro as FalhaProcessamentoDocumento).encerrada).toBe(false);

      expect((await prisma.documento.findUniqueOrThrow({ where: { id: documento.id } })).status).toBe(
        'EXTRAINDO_TEXTO',
      );
      expect(await prisma.analiseDocumento.count()).toBe(0);
      expect(await prisma.paginaProcessamentoDocumento.count()).toBe(0);
      expect(await prisma.auditoria.count()).toBe(0);
      expect((await prisma.empresa.findUniqueOrThrow({ where: { id: empresa.id } })).statusCadastro).toBe(
        'PROCESSANDO',
      );
    });

    it('depois do rollback, uma nova tentativa conclui normalmente', async () => {
      const { empresa } = await criarEmpresa(StatusCadastro.PROCESSANDO);
      const { documento, conteudo } = await criarDocumentoEmQuarentena(empresa.id, { mimeType: 'image/png' });
      const { useCase } = criarProcessador(conteudo, { ocr: async () => ({ texto: ' ', confianca: 0.1 }) });

      await useCase
        .executar(entrada(documento.id, { requestId: 'r'.repeat(150) }))
        .catch(() => undefined);
      const resultado = await useCase.executar(entrada(documento.id, { tentativa: 2 }));

      expect(resultado).toEqual({ resultado: 'CONCLUIDO', status: StatusDocumento.ILEGIVEL });
      expect(await prisma.analiseDocumento.count()).toBe(1);
    });

    it('documento ilegível muda o cadastro para CORRECAO_NECESSARIA e audita como sistema', async () => {
      const { empresa } = await criarEmpresa(StatusCadastro.PROCESSANDO);
      const { documento, conteudo } = await criarDocumentoEmQuarentena(empresa.id, { mimeType: 'image/png' });
      const { useCase } = criarProcessador(conteudo, { ocr: async () => ({ texto: '', confianca: 0 }) });

      const resultado = await useCase.executar(entrada(documento.id));

      expect(resultado).toEqual({ resultado: 'CONCLUIDO', status: StatusDocumento.ILEGIVEL });
      expect((await prisma.empresa.findUniqueOrThrow({ where: { id: empresa.id } })).statusCadastro).toBe(
        'CORRECAO_NECESSARIA',
      );

      const auditorias = await prisma.auditoria.findMany();
      expect(auditorias).toHaveLength(1);
      expect(auditorias[0]).toEqual(
        expect.objectContaining({
          autorId: null,
          acao: 'CORRECAO_SOLICITADA',
          entidadeId: empresa.id,
          requestId: 'req-12345678',
        }),
      );
    });

    it('texto com caractere NUL é gravado sem erro (o PostgreSQL não aceita NUL)', async () => {
      const { empresa } = await criarEmpresa();
      const { documento, conteudo } = await criarDocumentoEmQuarentena(empresa.id, { mimeType: 'image/png' });
      const { useCase } = criarProcessador(conteudo, {
        ocr: async () => ({ texto: 'abc\u0000def', confianca: 0.9 }),
      });

      await expect(useCase.executar(entrada(documento.id))).resolves.toEqual({
        resultado: 'CONCLUIDO',
        status: StatusDocumento.LIDO,
      });

      expect((await prisma.paginaProcessamentoDocumento.findFirstOrThrow()).texto).toBe('abcdef');
    });

    it('arquivo suspeito: REJEITADO, nada é promovido nem lido, e o motivo fica registrado', async () => {
      const { empresa } = await criarEmpresa();
      const { documento, conteudo } = await criarDocumentoEmQuarentena(empresa.id);
      const { useCase, storage, ocr } = criarProcessador(conteudo, { seguro: false });

      const resultado = await useCase.executar(entrada(documento.id));

      expect(resultado).toEqual({ resultado: 'REJEITADO' });
      expect(storage.promoverQuarentena).not.toHaveBeenCalled();
      expect(ocr.extrair).not.toHaveBeenCalled();

      const salvo = await prisma.documento.findUniqueOrThrow({
        where: { id: documento.id },
        include: { processamento: true },
      });
      expect(salvo.status).toBe('REJEITADO');
      expect(salvo.storageKey).toContain('quarantine/');
      expect(salvo.processamento).toEqual(
        expect.objectContaining({ erroCodigo: 'ARQUIVO_REJEITADO', tipoFalha: 'DEFINITIVA' }),
      );
      expect(salvo.processamento?.concluidoEm).toBeInstanceOf(Date);
    });

    it('um documento rejeitado nunca é processado depois', async () => {
      const { empresa } = await criarEmpresa();
      const { documento, conteudo } = await criarDocumentoEmQuarentena(empresa.id);
      const rejeita = criarProcessador(conteudo, { seguro: false });
      await rejeita.useCase.executar(entrada(documento.id));

      const aprova = criarProcessador(conteudo, { seguro: true });
      const resultado = await aprova.useCase.executar(entrada(documento.id));

      expect(resultado).toEqual({ resultado: 'IGNORADO', motivo: 'REJEITADO' });
      expect(aprova.storage.baixar).not.toHaveBeenCalled();
    });
  });

  describe('falhas e consulta de falhas', () => {
    it('tentativas esgotadas levam o documento a FALHOU e a falha pode ser localizada', async () => {
      const { empresa } = await criarEmpresa();
      const { documento, conteudo } = await criarDocumentoEmQuarentena(empresa.id, { mimeType: 'image/png' });
      const { useCase } = criarProcessador(conteudo, {
        ocr: async () => {
          throw new Error('OCR fora do ar');
        },
      });

      await useCase.executar(entrada(documento.id, { tentativa: 1 })).catch(() => undefined);

      // Falha temporária em andamento: aparece só na lista completa.
      const emAndamento = await unitOfWork.executar((repos) =>
        repos.processamentos.listarComFalha({ apenasEncerrados: true, limite: 10 }),
      );
      expect(emAndamento).toHaveLength(0);

      await useCase.executar(entrada(documento.id, { tentativa: 3 })).catch(() => undefined);

      const encerradas = await unitOfWork.executar((repos) =>
        repos.processamentos.listarComFalha({ apenasEncerrados: true, limite: 10 }),
      );

      expect(encerradas).toHaveLength(1);
      expect(encerradas[0]).toEqual(
        expect.objectContaining({
          documentoId: documento.id,
          tipoFalha: 'TEMPORARIA',
          erroCodigo: 'ERRO_TRANSITORIO',
          tentativas: 3,
        }),
      );
      expect((await prisma.documento.findUniqueOrThrow({ where: { id: documento.id } })).status).toBe('FALHOU');
    });

    it('a falha temporária de uma tentativa é limpa quando a seguinte conclui', async () => {
      const { empresa } = await criarEmpresa();
      const { documento, conteudo } = await criarDocumentoEmQuarentena(empresa.id, { mimeType: 'image/png' });
      let chamadas = 0;
      const { useCase } = criarProcessador(conteudo, {
        ocr: async () => {
          chamadas += 1;
          if (chamadas === 1) throw new Error('instável');

          return { texto: 'ok', confianca: 0.9 };
        },
      });

      await useCase.executar(entrada(documento.id, { tentativa: 1 })).catch(() => undefined);
      await useCase.executar(entrada(documento.id, { tentativa: 2 }));

      const processamento = await prisma.processamentoDocumento.findUniqueOrThrow({
        where: { documentoId: documento.id },
      });
      expect(processamento.tipoFalha).toBeNull();
      expect(processamento.erroCodigo).toBeNull();
      expect(processamento.tentativas).toBe(2);
      expect(processamento.concluidoEm).toBeInstanceOf(Date);
    });

    it('registrarFalhaFinal fecha um documento abandonado e não sobrescreve um já lido', async () => {
      const { empresa } = await criarEmpresa();
      const abandonado = await criarDocumentoEmQuarentena(empresa.id, { tipo: TipoDocumento.CARTAO_CNPJ });
      const lido = await criarDocumentoEmQuarentena(empresa.id, { tipo: TipoDocumento.CONTRATO_SOCIAL });
      await prisma.documento.update({ where: { id: lido.documento.id }, data: { status: 'LIDO' } });

      const { useCase } = criarProcessador(abandonado.conteudo);
      const classificacao = { tipo: 'TEMPORARIA' as const, codigo: 'JOB_TRAVADO' };

      await useCase.registrarFalhaFinal({ documentoId: abandonado.documento.id, versao: 1 }, classificacao, {
        jobId: 'documento:x:v1',
        tentativa: 3,
      });
      await useCase.registrarFalhaFinal({ documentoId: lido.documento.id, versao: 1 }, classificacao, {
        jobId: 'documento:y:v1',
        tentativa: 3,
      });

      expect((await prisma.documento.findUniqueOrThrow({ where: { id: abandonado.documento.id } })).status).toBe(
        'FALHOU',
      );
      expect((await prisma.documento.findUniqueOrThrow({ where: { id: lido.documento.id } })).status).toBe('LIDO');
    });
  });
});
