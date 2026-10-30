/**
 * Fumaça da orquestração com as bibliotecas REAIS dos Épicos 06/07 (pdf.js,
 * canvas, sharp), sobre arquivos gerados aqui. Só o OCR (Tesseract baixa o
 * idioma de um CDN) e o armazenamento são substituídos.
 *
 * Roda com tsx, e não com jest, porque o jest transpila `import()` para
 * `require()` e não consegue carregar o pdf.js (ESM). O build de produção
 * (module: nodenext) mantém o import dinâmico e funciona.
 *
 *   npm run test:smoke:documentos
 */
import assert from 'node:assert/strict';

import { PDFDocument, StandardFonts } from 'pdf-lib';
import sharp from 'sharp';

import type { DocumentStoragePort } from '../../src/application/documentos/ports/document-storage.port';
import type { OcrProvider } from '../../src/application/documentos/ports/ocr-provider';
import { montarJobIdDocumento } from '../../src/application/documentos/processamento/job-id';
import { DocumentoConfiancaService } from '../../src/application/documentos/services/documento-confianca.service';
import { DocumentoHashService } from '../../src/application/documentos/services/documento-hash.service';
import { DocumentoLegibilidadeService } from '../../src/application/documentos/services/documento-legibilidade.service';
import { DocumentoPaginaOcrService } from '../../src/application/documentos/services/documento-pagina-ocr.service';
import { DocumentoPreparadorImagemService } from '../../src/application/documentos/services/documento-preparador-imagem.service';
import { DocumentoRenderizadorPdfService } from '../../src/application/documentos/services/documento-renderizador-pdf.service';
import { DocumentoTextoPdfService } from '../../src/application/documentos/services/documento-texto-pdf.service';
import { DocumentoTimeoutService } from '../../src/application/documentos/services/documento-timeout.service';
import { ProcessarDocumentoUseCase } from '../../src/application/documentos/use-cases/processar-documento.use-case';
import {
  Perfil,
  StatusCadastro,
  StatusDocumento,
  StatusUsuario,
  TipoDocumento,
} from '../../src/domain/enums';
import { ScannerBasicoProvider } from '../../src/infrastructure/providers/scanner-basico.provider';
import { FakeUnitOfWork } from '../../src/testing/fakes/fake-unit-of-work';

const hash = new DocumentoHashService();

async function pdfDigital(textos: string[]): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const fonte = await pdf.embedFont(StandardFonts.Helvetica);

  for (const texto of textos) {
    pdf
      .addPage([400, 400])
      .drawText(texto, { x: 40, y: 200, size: 18, font: fonte });
  }

  return Buffer.from(await pdf.save());
}

/** Páginas sem texto: o que um PDF escaneado parece para o extrator. */
async function pdfSemTexto(paginas: number): Promise<Buffer> {
  const pdf = await PDFDocument.create();

  for (let i = 0; i < paginas; i += 1) {
    pdf.addPage([300, 300]);
  }

  return Buffer.from(await pdf.save());
}

async function imagemPng(): Promise<Buffer> {
  return sharp({
    create: { width: 200, height: 100, channels: 3, background: '#ffffff' },
  })
    .png()
    .toBuffer();
}

async function executar(conteudo: Buffer, mimeType: string) {
  const unitOfWork = new FakeUnitOfWork();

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
    statusCadastro: StatusCadastro.PROCESSANDO,
  });

  const documento = await unitOfWork.documentos.criar({
    empresaId: empresa.id,
    tipo: TipoDocumento.CARTAO_CNPJ,
    storageKey: 'quarantine/real-1',
    nomeOriginal: 'arquivo',
    mimeType,
    tamanhoBytes: conteudo.length,
    sha256: hash.calcularSha256(conteudo),
    versao: 1,
    atual: true,
  });
  await unitOfWork.documentos.atualizarStatus(
    documento.id,
    StatusDocumento.EM_QUARENTENA,
  );
  await unitOfWork.processamentos.criar({
    documentoId: documento.id,
    versao: 1,
    jobId: montarJobIdDocumento(documento.id, 1),
  });

  const storage: DocumentStoragePort = {
    uploadPrivado: async () => ({ storageKey: 'x' }),
    uploadQuarentena: async () => ({ storageKey: 'x' }),
    promoverQuarentena: async () => undefined,
    gerarUrlAssinada: async () => ({ url: 'x' }),
    baixar: async () => conteudo,
  };

  const imagensRecebidasPeloOcr: Buffer[] = [];
  const ocr: OcrProvider = {
    extrair: async (imagem) => {
      imagensRecebidasPeloOcr.push(imagem);

      return { texto: 'CNPJ 11.222.333/0001-81', confianca: 0.92 };
    },
  };

  const useCase = new ProcessarDocumentoUseCase(
    unitOfWork,
    storage,
    new ScannerBasicoProvider(),
    ocr,
    { timeoutMs: 30_000, tamanhoMaximoBytes: 10 * 1024 * 1024 },
    hash,
    new DocumentoTextoPdfService(),
    new DocumentoPaginaOcrService(),
    new DocumentoRenderizadorPdfService(),
    new DocumentoPreparadorImagemService(),
    new DocumentoConfiancaService(),
    new DocumentoLegibilidadeService(),
    new DocumentoTimeoutService(),
  );

  const resultado = await useCase.executar({
    documentoId: documento.id,
    versao: 1,
    jobId: montarJobIdDocumento(documento.id, 1),
    tentativa: 1,
    maxTentativas: 3,
  });

  return { resultado, imagensRecebidasPeloOcr, unitOfWork, documento };
}

const cenarios: [string, () => Promise<void>][] = [
  [
    'PDF digital: lê o texto nativo e não chama o OCR',
    async () => {
      const r = await executar(
        await pdfDigital(['Cartao CNPJ pagina um', 'Segunda pagina']),
        'application/pdf',
      );

      assert.deepEqual(r.resultado, {
        resultado: 'CONCLUIDO',
        status: StatusDocumento.LIDO,
      });
      assert.equal(r.imagensRecebidasPeloOcr.length, 0);

      const paginas = await r.unitOfWork.processamentos.listarPaginas(
        r.documento.id,
      );
      assert.deepEqual(
        paginas.map((p) => p.origem),
        ['TEXTO_NATIVO', 'TEXTO_NATIVO'],
      );
      assert.match(paginas[0]?.texto ?? '', /Cartao CNPJ pagina um/);
    },
  ],
  [
    'PDF escaneado: renderiza, prepara a imagem e roda o OCR por página',
    async () => {
      const r = await executar(await pdfSemTexto(2), 'application/pdf');

      assert.deepEqual(r.resultado, {
        resultado: 'CONCLUIDO',
        status: StatusDocumento.LIDO,
      });
      assert.equal(r.imagensRecebidasPeloOcr.length, 2);

      const meta = await sharp(r.imagensRecebidasPeloOcr[0]).metadata();
      assert.equal(meta.format, 'png');
      assert.ok((meta.width ?? 0) > 0);

      const analise = r.unitOfWork.processamentos.analises.get(r.documento.id);
      assert.deepEqual(analise?.confiancaPorPagina, [
        { numeroPagina: 1, confianca: 0.92 },
        { numeroPagina: 2, confianca: 0.92 },
      ]);
      assert.ok(Math.abs((analise?.confiancaGeral ?? 0) - 0.92) < 1e-9);
    },
  ],
  [
    'imagem PNG: prepara e roda o OCR',
    async () => {
      const r = await executar(await imagemPng(), 'image/png');

      assert.deepEqual(r.resultado, {
        resultado: 'CONCLUIDO',
        status: StatusDocumento.LIDO,
      });
      assert.equal(r.imagensRecebidasPeloOcr.length, 1);
    },
  ],
  [
    'PDF com JavaScript embutido é rejeitado e nunca é lido',
    async () => {
      const base = (await pdfDigital(['x'])).toString('latin1');
      const malicioso = Buffer.from(
        `${base}\n1 0 obj\n<< /S /JavaScript /JS (app.alert(1)) >>\nendobj\n`,
        'latin1',
      );

      const r = await executar(malicioso, 'application/pdf');

      assert.deepEqual(r.resultado, { resultado: 'REJEITADO' });
      assert.equal(r.imagensRecebidasPeloOcr.length, 0);
      assert.equal(
        (await r.unitOfWork.documentos.buscarPorId(r.documento.id))?.status,
        StatusDocumento.REJEITADO,
      );
    },
  ],
];

async function main(): Promise<void> {
  let falhas = 0;

  for (const [nome, cenario] of cenarios) {
    try {
      await cenario();
      console.log(`  ok    ${nome}`);
    } catch (erro) {
      falhas += 1;
      console.log(`  FALHA ${nome}`);
      console.log(erro instanceof Error ? (erro.stack ?? erro.message) : erro);
    }
  }

  console.log(`\n${cenarios.length - falhas}/${cenarios.length} cenários ok`);
  process.exit(falhas === 0 ? 0 : 1);
}

void main();
