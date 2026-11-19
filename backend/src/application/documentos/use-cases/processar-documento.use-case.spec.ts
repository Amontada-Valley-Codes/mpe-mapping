import { describe, expect, it, jest } from '@jest/globals';

import {
  EstadoAcesso,
  Perfil,
  StatusCadastro,
  StatusDocumento,
  StatusUsuario,
  TipoDocumento,
} from '../../../domain/enums';
import { FakeDocumentScanner } from '../../../testing/fakes/fake-document-scanner';
import { FakeUnitOfWork } from '../../../testing/fakes/fake-unit-of-work';
import {
  ArquivoNaoEncontradoError,
  FalhaProcessamentoDocumento,
} from '../errors/documento-processamento.errors';
import type { DocumentStoragePort } from '../ports/document-storage.port';
import type { OcrProvider } from '../ports/ocr-provider';
import { montarJobIdDocumento } from '../processamento/job-id';
import { DocumentoConfiancaService } from '../services/documento-confianca.service';
import { DocumentoHashService } from '../services/documento-hash.service';
import { DocumentoLegibilidadeService } from '../services/documento-legibilidade.service';
import { DocumentoPaginaOcrService } from '../services/documento-pagina-ocr.service';
import { DocumentoPreparadorImagemService } from '../services/documento-preparador-imagem.service';
import { DocumentoRenderizadorPdfService } from '../services/documento-renderizador-pdf.service';
import { DocumentoTextoPdfService } from '../services/documento-texto-pdf.service';
import {
  DocumentoTimeoutError,
  DocumentoTimeoutService,
} from '../services/documento-timeout.service';
import {
  montarStorageKeyDefinitiva,
  ProcessarDocumentoUseCase,
} from './processar-documento.use-case';

const hash = new DocumentoHashService();

type Opcoes = {
  mimeType?: string;
  conteudo?: Buffer;
  statusInicial?: StatusDocumento;
  storageKey?: string;
  statusCadastro?: StatusCadastro;
  tipo?: TipoDocumento;
  scanSeguro?: boolean;
  paginasPdf?: string[];
};

async function criarCenario(opcoes: Opcoes = {}) {
  const unitOfWork = new FakeUnitOfWork();

  const conteudo = opcoes.conteudo ?? Buffer.from('conteudo-do-arquivo');

  const usuario = await unitOfWork.usuarios.criar({
    nome: 'Maria',
    email: 'maria@empresa.com',
    emailNormalizado: 'maria@empresa.com',
    senhaHash: 'hash',
    perfil: Perfil.MPE,
    status: StatusUsuario.ATIVO,
  });

  const empresa = await unitOfWork.empresas.criar({
    usuarioId: usuario.id,
    cnpj: '11222333000181',
    razaoSocial: 'Empresa Teste LTDA',
    nomeFantasia: 'Empresa Teste',
    situacaoCadastral: 'Ativa',
    cep: '60000000',
    logradouro: 'Rua Teste',
    numero: '100',
    bairro: 'Centro',
    municipio: 'Fortaleza',
    uf: 'CE',
    statusCadastro: opcoes.statusCadastro ?? StatusCadastro.PROCESSANDO,
  });

  const documento = await unitOfWork.documentos.criar({
    empresaId: empresa.id,
    tipo: opcoes.tipo ?? TipoDocumento.CONTRATO_SOCIAL,
    storageKey: opcoes.storageKey ?? 'quarantine/arquivo-1',
    nomeOriginal: 'arquivo',
    mimeType: opcoes.mimeType ?? 'application/pdf',
    tamanhoBytes: conteudo.length,
    sha256: hash.calcularSha256(conteudo),
    versao: 1,
    atual: true,
  });

  await unitOfWork.documentos.atualizarStatus(
    documento.id,
    opcoes.statusInicial ?? StatusDocumento.EM_QUARENTENA,
  );

  await unitOfWork.processamentos.criar({
    documentoId: documento.id,
    versao: 1,
    jobId: montarJobIdDocumento(documento.id, 1),
  });

  const storage: jest.Mocked<DocumentStoragePort> = {
    uploadPrivado: jest.fn(),
    uploadQuarentena: jest.fn(),
    promoverQuarentena: jest.fn<DocumentStoragePort['promoverQuarentena']>(),
    gerarUrlAssinada: jest.fn(),
    baixar: jest.fn<DocumentStoragePort['baixar']>(),
  };
  storage.baixar.mockResolvedValue(conteudo);

  const ocr = {
    extrair: jest.fn<OcrProvider['extrair']>(),
  };
  ocr.extrair.mockResolvedValue({ texto: 'texto lido por ocr', confianca: 0.9 });

  const textoPdf = {
    extrair: jest.fn<DocumentoTextoPdfService['extrair']>(),
  };
  const paginasPdf = opcoes.paginasPdf ?? ['texto nativo da pagina'];
  textoPdf.extrair.mockResolvedValue({
    paginas: paginasPdf,
    texto: paginasPdf.join('\n'),
    quantidadePaginas: paginasPdf.length,
  });

  const renderizador = {
    renderizar: jest.fn<DocumentoRenderizadorPdfService['renderizar']>(),
  };
  renderizador.renderizar.mockImplementation(async (_buffer, numeroPagina) => ({
    numeroPagina,
    buffer: Buffer.from(`pagina-${numeroPagina}`),
    largura: 10,
    altura: 10,
  }));

  const preparador = {
    preparar: jest.fn<DocumentoPreparadorImagemService['preparar']>(),
  };
  preparador.preparar.mockImplementation(async (imagem) => imagem);

  const useCase = new ProcessarDocumentoUseCase(
    unitOfWork,
    storage,
    new FakeDocumentScanner({ seguro: opcoes.scanSeguro ?? true }),
    ocr,
    { timeoutMs: 1000, tamanhoMaximoBytes: 10 * 1024 * 1024 },
    hash,
    textoPdf as unknown as DocumentoTextoPdfService,
    new DocumentoPaginaOcrService(),
    renderizador as unknown as DocumentoRenderizadorPdfService,
    preparador as unknown as DocumentoPreparadorImagemService,
    new DocumentoConfiancaService(),
    new DocumentoLegibilidadeService(),
    new DocumentoTimeoutService(),
  );

  const entrada = (extra: Partial<Parameters<typeof useCase.executar>[0]> = {}) => ({
    documentoId: documento.id,
    versao: 1,
    jobId: montarJobIdDocumento(documento.id, 1),
    tentativa: 1,
    maxTentativas: 3,
    requestId: 'req-12345678',
    ...extra,
  });

  return {
    unitOfWork,
    empresa,
    documento,
    storage,
    ocr,
    textoPdf,
    renderizador,
    preparador,
    useCase,
    entrada,
  };
}

async function statusDe(unitOfWork: FakeUnitOfWork, id: string) {
  return (await unitOfWork.documentos.buscarPorId(id))?.status;
}

describe('ProcessarDocumentoUseCase', () => {
  describe('formatos', () => {
    it('PDF digital usa o texto nativo e não executa OCR', async () => {
      const c = await criarCenario({ paginasPdf: ['Texto da pagina 1', 'Texto da pagina 2'] });

      const resultado = await c.useCase.executar(c.entrada());

      expect(resultado).toEqual({ resultado: 'CONCLUIDO', status: StatusDocumento.LIDO });
      expect(c.ocr.extrair).not.toHaveBeenCalled();
      expect(c.renderizador.renderizar).not.toHaveBeenCalled();
      expect(c.preparador.preparar).not.toHaveBeenCalled();

      const paginas = await c.unitOfWork.processamentos.listarPaginas(c.documento.id);
      expect(paginas.map((p) => p.origem)).toEqual(['TEXTO_NATIVO', 'TEXTO_NATIVO']);
      expect(c.unitOfWork.processamentos.analises.get(c.documento.id)).toEqual(
        expect.objectContaining({ confiancaGeral: null, confiancaPorPagina: [], provedor: 'pdfjs' }),
      );
    });

    it('PDF escaneado renderiza, prepara e roda OCR só nas páginas sem texto', async () => {
      const c = await criarCenario({ paginasPdf: ['Texto nativo', '', ''] });
      c.ocr.extrair
        .mockResolvedValueOnce({ texto: 'pagina 2 ocr', confianca: 0.8 })
        .mockResolvedValueOnce({ texto: 'pagina 3 ocr', confianca: 0.6 });

      const resultado = await c.useCase.executar(c.entrada());

      expect(resultado).toEqual({ resultado: 'CONCLUIDO', status: StatusDocumento.LIDO });
      expect(c.renderizador.renderizar).toHaveBeenCalledTimes(2);
      expect(c.renderizador.renderizar).toHaveBeenNthCalledWith(1, expect.any(Buffer), 2);
      expect(c.renderizador.renderizar).toHaveBeenNthCalledWith(2, expect.any(Buffer), 3);
      expect(c.preparador.preparar).toHaveBeenCalledTimes(2);
      expect(c.ocr.extrair).toHaveBeenCalledTimes(2);

      const paginas = await c.unitOfWork.processamentos.listarPaginas(c.documento.id);
      expect(paginas.map((p) => [p.numeroPagina, p.origem])).toEqual([
        [1, 'TEXTO_NATIVO'],
        [2, 'OCR'],
        [3, 'OCR'],
      ]);
    });

    it.each(['image/png', 'image/jpeg'])(
      'imagem %s passa por preparação e OCR, sem renderizar PDF',
      async (mimeType) => {
        const c = await criarCenario({ mimeType });

        const resultado = await c.useCase.executar(c.entrada());

        expect(resultado).toEqual({ resultado: 'CONCLUIDO', status: StatusDocumento.LIDO });
        expect(c.textoPdf.extrair).not.toHaveBeenCalled();
        expect(c.renderizador.renderizar).not.toHaveBeenCalled();
        expect(c.preparador.preparar).toHaveBeenCalledTimes(1);
        expect(c.ocr.extrair).toHaveBeenCalledTimes(1);
      },
    );
  });

  describe('confiança', () => {
    it('persiste confiança por página e a média geral só das páginas de OCR', async () => {
      const c = await criarCenario({ paginasPdf: ['Texto nativo', '', ''] });
      c.ocr.extrair
        .mockResolvedValueOnce({ texto: 'a', confianca: 0.8 })
        .mockResolvedValueOnce({ texto: 'b', confianca: 0.6 });

      await c.useCase.executar(c.entrada());

      const analise = c.unitOfWork.processamentos.analises.get(c.documento.id);

      expect(analise?.confiancaPorPagina).toEqual([
        { numeroPagina: 2, confianca: 0.8 },
        { numeroPagina: 3, confianca: 0.6 },
      ]);
      expect(analise?.confiancaGeral).toBeCloseTo(0.7);
      expect(analise?.provedor).toBe('pdfjs+ocr');
    });
  });

  describe('ilegibilidade', () => {
    it('marca ILEGIVEL e pede correção do cadastro que está em PROCESSANDO', async () => {
      const c = await criarCenario({ mimeType: 'image/png', statusCadastro: StatusCadastro.PROCESSANDO });
      c.ocr.extrair.mockResolvedValue({ texto: '   ', confianca: 0.1 });

      const resultado = await c.useCase.executar(c.entrada());

      expect(resultado).toEqual({ resultado: 'CONCLUIDO', status: StatusDocumento.ILEGIVEL });
      expect(await statusDe(c.unitOfWork, c.documento.id)).toBe(StatusDocumento.ILEGIVEL);

      const empresa = await c.unitOfWork.empresas.buscarPorId(c.empresa.id);
      expect(empresa?.statusCadastro).toBe(StatusCadastro.CORRECAO_NECESSARIA);
      expect(c.unitOfWork.auditorias.auditorias).toHaveLength(1);
      expect(c.unitOfWork.auditorias.auditorias[0]).toEqual(
        expect.objectContaining({ autorId: null, acao: 'CORRECAO_SOLICITADA' }),
      );
    });

    it('não altera o cadastro quando a transição não é permitida a partir do estado atual', async () => {
      const c = await criarCenario({ mimeType: 'image/png', statusCadastro: StatusCadastro.DOCUMENTOS_PENDENTES });
      c.ocr.extrair.mockResolvedValue({ texto: '', confianca: 0 });

      await c.useCase.executar(c.entrada());

      const empresa = await c.unitOfWork.empresas.buscarPorId(c.empresa.id);
      expect(empresa?.statusCadastro).toBe(StatusCadastro.DOCUMENTOS_PENDENTES);
      expect(await statusDe(c.unitOfWork, c.documento.id)).toBe(StatusDocumento.ILEGIVEL);
    });

    it('documento opcional legível não mexe no cadastro sem o cartão CNPJ', async () => {
      const c = await criarCenario({
        statusCadastro: StatusCadastro.PROCESSANDO,
        tipo: TipoDocumento.CONTRATO_SOCIAL,
      });

      await c.useCase.executar(c.entrada());

      const empresa = await c.unitOfWork.empresas.buscarPorId(c.empresa.id);
      expect(empresa?.statusCadastro).toBe(StatusCadastro.PROCESSANDO);
    });
  });

  describe('avanço do cadastro depois da leitura', () => {
    async function adicionarOutros(
      c: Awaited<ReturnType<typeof criarCenario>>,
      statusPorTipo: Partial<Record<TipoDocumento, StatusDocumento>>,
    ) {
      for (const [tipo, status] of Object.entries(statusPorTipo) as [
        TipoDocumento,
        StatusDocumento,
      ][]) {
        const criado = await c.unitOfWork.documentos.criar({
          empresaId: c.empresa.id,
          tipo,
          storageKey: `privado/${tipo}`,
          nomeOriginal: 'outro',
          mimeType: 'application/pdf',
          tamanhoBytes: 10,
          sha256: 'b'.repeat(64),
        });

        await c.unitOfWork.documentos.atualizarStatus(criado.id, status);
      }
    }

    it('cartão CNPJ lido com o número da empresa: aprova e libera sozinho', async () => {
      const c = await criarCenario({
        statusCadastro: StatusCadastro.PROCESSANDO,
        tipo: TipoDocumento.CARTAO_CNPJ,
        paginasPdf: ['COMPROVANTE DE INSCRICAO CNPJ 11.222.333/0001-81'],
      });

      await c.useCase.executar(c.entrada());

      const empresa = await c.unitOfWork.empresas.buscarPorId(c.empresa.id);

      expect(empresa?.statusCadastro).toBe(StatusCadastro.APROVADO);
      expect(empresa?.estadoAcesso).toBe(EstadoAcesso.LIBERADO);
      expect(c.unitOfWork.auditorias.auditorias).toEqual([
        expect.objectContaining({
          autorId: null,
          acao: 'CADASTRO_MPE_APROVADO',
          dadosAntes: { statusCadastro: StatusCadastro.PROCESSANDO },
          dadosDepois: { statusCadastro: StatusCadastro.APROVADO },
        }),
      ]);
    });

    it('cartão CNPJ sem o número da empresa no texto: pede outro arquivo', async () => {
      const c = await criarCenario({
        statusCadastro: StatusCadastro.PROCESSANDO,
        tipo: TipoDocumento.CARTAO_CNPJ,
        paginasPdf: ['uma foto qualquer, sem o CNPJ'],
      });

      await c.useCase.executar(c.entrada());

      const empresa = await c.unitOfWork.empresas.buscarPorId(c.empresa.id);

      expect(await statusDe(c.unitOfWork, c.documento.id)).toBe(StatusDocumento.ILEGIVEL);
      expect(empresa?.statusCadastro).toBe(StatusCadastro.CORRECAO_NECESSARIA);
      expect(empresa?.estadoAcesso).not.toBe(EstadoAcesso.LIBERADO);
    });

    it('espera enquanto falta o cartão CNPJ', async () => {
      const c = await criarCenario({
        statusCadastro: StatusCadastro.PROCESSANDO,
        tipo: TipoDocumento.CONTRATO_SOCIAL,
      });

      await c.useCase.executar(c.entrada());

      const empresa = await c.unitOfWork.empresas.buscarPorId(c.empresa.id);

      expect(empresa?.statusCadastro).toBe(StatusCadastro.PROCESSANDO);
    });

    it('espera enquanto outro documento ainda está sendo processado', async () => {
      const c = await criarCenario({
        statusCadastro: StatusCadastro.PROCESSANDO,
        tipo: TipoDocumento.CONTRATO_SOCIAL,
      });
      await adicionarOutros(c, { CARTAO_CNPJ: StatusDocumento.EXTRAINDO_TEXTO });

      await c.useCase.executar(c.entrada());

      const empresa = await c.unitOfWork.empresas.buscarPorId(c.empresa.id);

      expect(empresa?.statusCadastro).toBe(StatusCadastro.PROCESSANDO);
    });

    it('se todos terminaram e algum ficou ilegível, devolve ao MPE em vez de travar', async () => {
      const c = await criarCenario({
        statusCadastro: StatusCadastro.PROCESSANDO,
        tipo: TipoDocumento.CONTRATO_SOCIAL,
      });
      await adicionarOutros(c, { CARTAO_CNPJ: StatusDocumento.ILEGIVEL });

      await c.useCase.executar(c.entrada());

      const empresa = await c.unitOfWork.empresas.buscarPorId(c.empresa.id);

      expect(empresa?.statusCadastro).toBe(StatusCadastro.CORRECAO_NECESSARIA);
      expect(c.unitOfWork.auditorias.auditorias[0]).toMatchObject({
        acao: 'CORRECAO_SOLICITADA',
        autorId: null,
      });
    });

    it('não mexe em cadastro que já foi decidido', async () => {
      const c = await criarCenario({ statusCadastro: StatusCadastro.APROVADO });
      await adicionarOutros(c, {
        CONTRATO_SOCIAL: StatusDocumento.LIDO,
        COMPROVANTE_ENDERECO: StatusDocumento.LIDO,
        DOCUMENTO_SOCIO: StatusDocumento.LIDO,
      });

      await c.useCase.executar(c.entrada());

      const empresa = await c.unitOfWork.empresas.buscarPorId(c.empresa.id);

      expect(empresa?.statusCadastro).toBe(StatusCadastro.APROVADO);
      expect(c.unitOfWork.auditorias.auditorias).toHaveLength(0);
    });
  });

  describe('segurança e quarentena', () => {
    it('promove o arquivo e atualiza a storageKey somente depois do scan seguro', async () => {
      const c = await criarCenario();

      await c.useCase.executar(c.entrada());

      const destino = montarStorageKeyDefinitiva(c.documento);

      expect(c.storage.promoverQuarentena).toHaveBeenCalledWith({
        storageKey: 'quarantine/arquivo-1',
        destinoStorageKey: destino,
      });
      expect((await c.unitOfWork.documentos.buscarPorId(c.documento.id))?.storageKey).toBe(destino);
    });

    it('scan suspeito rejeita o documento, não promove e não lê', async () => {
      const c = await criarCenario({ scanSeguro: false });

      const resultado = await c.useCase.executar(c.entrada());

      expect(resultado).toEqual({ resultado: 'REJEITADO' });
      expect(await statusDe(c.unitOfWork, c.documento.id)).toBe(StatusDocumento.REJEITADO);
      expect(c.storage.promoverQuarentena).not.toHaveBeenCalled();
      expect(c.textoPdf.extrair).not.toHaveBeenCalled();
      expect(c.ocr.extrair).not.toHaveBeenCalled();
    });

    it('documento REJEITADO nunca é processado', async () => {
      const c = await criarCenario({ statusInicial: StatusDocumento.REJEITADO });

      const resultado = await c.useCase.executar(c.entrada());

      expect(resultado).toEqual({ resultado: 'IGNORADO', motivo: 'REJEITADO' });
      expect(c.storage.baixar).not.toHaveBeenCalled();
      expect(c.ocr.extrair).not.toHaveBeenCalled();
    });

    it('documento ainda na quarentena é escaneado mesmo se o status já avançou', async () => {
      const c = await criarCenario({
        statusInicial: StatusDocumento.AGUARDANDO_PROCESSAMENTO,
        scanSeguro: false,
      });

      await expect(c.useCase.executar(c.entrada())).resolves.toBeDefined();

      expect(c.ocr.extrair).not.toHaveBeenCalled();
      expect(c.textoPdf.extrair).not.toHaveBeenCalled();
    });

    it('hash divergente é falha definitiva e fecha o documento como FALHOU', async () => {
      const c = await criarCenario();
      c.storage.baixar.mockResolvedValue(Buffer.from('arquivo adulterado'));

      const erro = await c.useCase.executar(c.entrada()).catch((e: unknown) => e);

      expect(erro).toBeInstanceOf(FalhaProcessamentoDocumento);
      expect((erro as FalhaProcessamentoDocumento).classificacao).toEqual({
        tipo: 'DEFINITIVA',
        codigo: 'HASH_DIVERGENTE',
      });
      expect((erro as FalhaProcessamentoDocumento).encerrada).toBe(true);
      expect(await statusDe(c.unitOfWork, c.documento.id)).toBe(StatusDocumento.FALHOU);
      expect(c.storage.promoverQuarentena).not.toHaveBeenCalled();
    });

    it('retoma quando uma tentativa anterior já moveu o arquivo e caiu antes de gravar', async () => {
      const c = await criarCenario();
      const destino = montarStorageKeyDefinitiva(c.documento);
      const conteudo = Buffer.from('conteudo-do-arquivo');

      c.storage.baixar.mockImplementation(async ({ storageKey }) => {
        if (storageKey === destino) {
          return conteudo;
        }
        throw new ArquivoNaoEncontradoError();
      });

      const resultado = await c.useCase.executar(c.entrada());

      expect(resultado.resultado).toBe('CONCLUIDO');
      expect(c.storage.promoverQuarentena).not.toHaveBeenCalled();
      expect((await c.unitOfWork.documentos.buscarPorId(c.documento.id))?.storageKey).toBe(destino);
    });
  });

  describe('versionamento e idempotência', () => {
    it('ignora job de versão que não é mais a atual', async () => {
      const c = await criarCenario();
      await c.unitOfWork.documentos.marcarComoNaoAtual(c.documento.id);

      const resultado = await c.useCase.executar(c.entrada());

      expect(resultado).toEqual({ resultado: 'IGNORADO', motivo: 'VERSAO_OBSOLETA' });
      expect(c.storage.baixar).not.toHaveBeenCalled();
    });

    it('ignora job com versão diferente da registrada no documento', async () => {
      const c = await criarCenario();

      const resultado = await c.useCase.executar(c.entrada({ versao: 7 }));

      expect(resultado).toEqual({ resultado: 'IGNORADO', motivo: 'VERSAO_OBSOLETA' });
    });

    it('ignora documento inexistente', async () => {
      const c = await criarCenario();

      const resultado = await c.useCase.executar(c.entrada({ documentoId: 'nao-existe' }));

      expect(resultado).toEqual({ resultado: 'IGNORADO', motivo: 'DOCUMENTO_INEXISTENTE' });
    });

    it('descarta o resultado se uma versão nova substituiu o documento durante o OCR', async () => {
      const c = await criarCenario({ mimeType: 'image/png' });
      c.ocr.extrair.mockImplementation(async () => {
        await c.unitOfWork.documentos.marcarComoNaoAtual(c.documento.id);
        return { texto: 'texto', confianca: 0.9 };
      });

      const resultado = await c.useCase.executar(c.entrada());

      expect(resultado).toEqual({ resultado: 'DESCARTADO' });
      expect(c.unitOfWork.processamentos.salvamentos).toBe(0);
      expect(await statusDe(c.unitOfWork, c.documento.id)).toBe(StatusDocumento.EXTRAINDO_TEXTO);
    });

    it('executar o mesmo job duas vezes não duplica análise nem páginas', async () => {
      const c = await criarCenario({ paginasPdf: ['a', 'b'] });

      const primeira = await c.useCase.executar(c.entrada());
      const segunda = await c.useCase.executar(c.entrada());

      expect(primeira.resultado).toBe('CONCLUIDO');
      expect(segunda).toEqual({ resultado: 'IGNORADO', motivo: 'JA_CONCLUIDO' });
      expect(c.unitOfWork.processamentos.salvamentos).toBe(1);
      expect(c.unitOfWork.processamentos.processamentos).toHaveLength(1);
      expect(await c.unitOfWork.processamentos.listarPaginas(c.documento.id)).toHaveLength(2);
    });

    it('duas execuções concorrentes gravam o resultado uma única vez', async () => {
      const c = await criarCenario({ mimeType: 'image/png' });

      const [a, b] = await Promise.all([
        c.useCase.executar(c.entrada()),
        c.useCase.executar(c.entrada()),
      ]);

      expect(c.unitOfWork.processamentos.salvamentos).toBe(1);
      expect([a.resultado, b.resultado].filter((r) => r === 'CONCLUIDO')).toHaveLength(1);
    });
  });

  describe('falhas e retentativas', () => {
    it('falha temporária não encerra: o documento segue em EXTRAINDO_TEXTO para o retry', async () => {
      const c = await criarCenario({ mimeType: 'image/png' });
      c.ocr.extrair.mockRejectedValue(new Error('OCR fora do ar'));

      const erro = await c.useCase.executar(c.entrada({ tentativa: 1 })).catch((e: unknown) => e);

      expect(erro).toBeInstanceOf(FalhaProcessamentoDocumento);
      expect((erro as FalhaProcessamentoDocumento).encerrada).toBe(false);
      expect((erro as FalhaProcessamentoDocumento).classificacao.tipo).toBe('TEMPORARIA');
      expect(await statusDe(c.unitOfWork, c.documento.id)).toBe(StatusDocumento.EXTRAINDO_TEXTO);

      const processamento = await c.unitOfWork.processamentos.buscarPorDocumentoId(c.documento.id);
      expect(processamento).toEqual(
        expect.objectContaining({ tentativas: 1, tipoFalha: 'TEMPORARIA', concluidoEm: null }),
      );
    });

    it('a nova tentativa continua de onde parou e conclui', async () => {
      const c = await criarCenario({ mimeType: 'image/png' });
      c.ocr.extrair.mockRejectedValueOnce(new Error('OCR fora do ar'));

      await c.useCase.executar(c.entrada({ tentativa: 1 })).catch(() => undefined);
      const resultado = await c.useCase.executar(c.entrada({ tentativa: 2 }));

      expect(resultado).toEqual({ resultado: 'CONCLUIDO', status: StatusDocumento.LIDO });

      const processamento = await c.unitOfWork.processamentos.buscarPorDocumentoId(c.documento.id);
      expect(processamento).toEqual(
        expect.objectContaining({ tentativas: 2, tipoFalha: null, erroCodigo: null }),
      );
      expect(processamento?.concluidoEm).toBeInstanceOf(Date);
    });

    it('esgotadas as tentativas, o documento vai para FALHOU', async () => {
      const c = await criarCenario({ mimeType: 'image/png' });
      c.ocr.extrair.mockRejectedValue(new Error('OCR fora do ar'));

      const erro = await c.useCase
        .executar(c.entrada({ tentativa: 3, maxTentativas: 3 }))
        .catch((e: unknown) => e);

      expect((erro as FalhaProcessamentoDocumento).encerrada).toBe(true);
      expect(await statusDe(c.unitOfWork, c.documento.id)).toBe(StatusDocumento.FALHOU);

      const processamento = await c.unitOfWork.processamentos.buscarPorDocumentoId(c.documento.id);
      expect(processamento?.concluidoEm).toBeInstanceOf(Date);
      expect(processamento?.tipoFalha).toBe('TEMPORARIA');
    });

    it('falha definitiva (PDF corrompido) encerra na primeira tentativa', async () => {
      const c = await criarCenario();
      const corrompido = Object.assign(new Error('Invalid PDF structure.'), { name: 'InvalidPDFException' });
      c.textoPdf.extrair.mockRejectedValue(corrompido);

      const erro = await c.useCase.executar(c.entrada({ tentativa: 1 })).catch((e: unknown) => e);

      expect((erro as FalhaProcessamentoDocumento).classificacao).toEqual({
        tipo: 'DEFINITIVA',
        codigo: 'PDF_INVALIDO',
      });
      expect((erro as FalhaProcessamentoDocumento).encerrada).toBe(true);
      expect(await statusDe(c.unitOfWork, c.documento.id)).toBe(StatusDocumento.FALHOU);
    });

    it('falha no armazenamento durante a quarentena é temporária e mantém o documento em quarentena', async () => {
      const c = await criarCenario();
      c.storage.baixar.mockRejectedValue(new Error('HTTP 503'));

      const erro = await c.useCase.executar(c.entrada({ tentativa: 1 })).catch((e: unknown) => e);

      expect((erro as FalhaProcessamentoDocumento).encerrada).toBe(false);
      expect(await statusDe(c.unitOfWork, c.documento.id)).toBe(StatusDocumento.EM_QUARENTENA);
    });

    it('esgotadas as tentativas ainda na quarentena, vai para FALHOU sem nunca ter sido lido', async () => {
      const c = await criarCenario();
      c.storage.baixar.mockRejectedValue(new Error('HTTP 503'));

      await c.useCase.executar(c.entrada({ tentativa: 3 })).catch(() => undefined);

      expect(await statusDe(c.unitOfWork, c.documento.id)).toBe(StatusDocumento.FALHOU);
      expect(c.ocr.extrair).not.toHaveBeenCalled();
    });

    it('timeout do OCR é respeitado e classificado como temporário', async () => {
      const c = await criarCenario({ mimeType: 'image/png' });
      c.ocr.extrair.mockImplementation(() => new Promise(() => undefined));

      const useCaseRapido = new ProcessarDocumentoUseCase(
        c.unitOfWork,
        c.storage,
        new FakeDocumentScanner(),
        c.ocr,
        { timeoutMs: 20, tamanhoMaximoBytes: 1024 },
        hash,
        c.textoPdf as unknown as DocumentoTextoPdfService,
        new DocumentoPaginaOcrService(),
        c.renderizador as unknown as DocumentoRenderizadorPdfService,
        c.preparador as unknown as DocumentoPreparadorImagemService,
        new DocumentoConfiancaService(),
        new DocumentoLegibilidadeService(),
        new DocumentoTimeoutService(),
      );

      const erro = await useCaseRapido.executar(c.entrada()).catch((e: unknown) => e);

      expect(erro).toBeInstanceOf(FalhaProcessamentoDocumento);
      expect((erro as FalhaProcessamentoDocumento).causa).toBeInstanceOf(DocumentoTimeoutError);
      expect((erro as FalhaProcessamentoDocumento).classificacao).toEqual({
        tipo: 'TEMPORARIA',
        codigo: 'TIMEOUT_PROCESSAMENTO',
      });
    });
  });

  describe('persistência transacional', () => {
    it('se a gravação falha no meio, nada é gravado e o documento continua em EXTRAINDO_TEXTO', async () => {
      const c = await criarCenario({ mimeType: 'image/png' });
      jest
        .spyOn(c.unitOfWork.processamentos, 'concluir')
        .mockRejectedValueOnce(new Error('conexão perdida'));

      await c.useCase.executar(c.entrada({ tentativa: 1 })).catch(() => undefined);

      expect(await statusDe(c.unitOfWork, c.documento.id)).toBe(StatusDocumento.EXTRAINDO_TEXTO);
      expect(c.unitOfWork.processamentos.analises.has(c.documento.id)).toBe(false);
      expect(await c.unitOfWork.processamentos.listarPaginas(c.documento.id)).toHaveLength(0);
    });
  });

  describe('limpeza do texto', () => {
    it('remove o caractere NUL, mas preserva outros zeros do texto', async () => {
      const c = await criarCenario({ mimeType: 'image/png' });
      c.ocr.extrair.mockResolvedValue({
        texto: 'protocolo 0000123  fim',
        confianca: 0.9,
      });

      await c.useCase.executar(c.entrada());

      const paginas = await c.unitOfWork.processamentos.listarPaginas(c.documento.id);
      expect(paginas[0]?.texto).toBe('protocolo 0000123 fim');
    });
  });

  describe('registrarFalhaFinal', () => {
    it('fecha como FALHOU um documento cujo job foi abandonado e é idempotente', async () => {
      const c = await criarCenario();
      await c.unitOfWork.documentos.atualizarStatus(c.documento.id, StatusDocumento.EXTRAINDO_TEXTO);

      const alvo = { documentoId: c.documento.id, versao: 1 };
      const contexto = { jobId: 'documento:x:v1', tentativa: 3 };
      const classificacao = { tipo: 'TEMPORARIA' as const, codigo: 'ERRO_TRANSITORIO' };

      await c.useCase.registrarFalhaFinal(alvo, classificacao, contexto);
      await c.useCase.registrarFalhaFinal(alvo, classificacao, contexto);

      expect(await statusDe(c.unitOfWork, c.documento.id)).toBe(StatusDocumento.FALHOU);
    });

    it('não sobrescreve um documento que já terminou', async () => {
      const c = await criarCenario();
      await c.unitOfWork.documentos.atualizarStatus(c.documento.id, StatusDocumento.LIDO);

      await c.useCase.registrarFalhaFinal(
        { documentoId: c.documento.id, versao: 1 },
        { tipo: 'TEMPORARIA', codigo: 'ERRO_TRANSITORIO' },
        { jobId: 'documento:x:v1', tentativa: 3 },
      );

      expect(await statusDe(c.unitOfWork, c.documento.id)).toBe(StatusDocumento.LIDO);
    });
  });
});
