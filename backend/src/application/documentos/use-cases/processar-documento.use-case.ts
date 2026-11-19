import { Inject, Injectable, Logger } from '@nestjs/common';

import {
  AuditAction,
  AuditResource,
} from '../../../domain/audit/audit-event';
import type { DocumentoEntity } from '../../../domain/entities/documento.entity';
import type { PaginaProcessadaEntity } from '../../../domain/entities/processamento-documento.entity';
import {
  listarPendenciasDocumentos,
  todosOsTiposEnviados,
} from '../../../domain/empresas/documentos-obrigatorios';
import {
  EstadoAcesso,
  StatusCadastro,
  StatusDocumento,
  StatusUsuario,
  TipoDocumento,
} from '../../../domain/enums';
import type { RepositoriosTransacionais, UnitOfWork } from '../../../domain/repositories/unit-of-work';
import { podeTransicionarCadastro } from '../../../domain/transitions/cadastro.transitions';
import {
  podeTransicionarDocumento,
  type ResponsavelTransicaoDocumento,
} from '../../../domain/transitions/documento.transitions';
import { UNIT_OF_WORK } from '../../auth/auth.tokens';
import { AuditService } from '../../auth/services/audit.service';
import {
  DOCUMENT_SCANNER,
  DOCUMENT_STORAGE,
  OCR_PROVIDER,
  PROCESSAMENTO_DOCUMENTO_CONFIG,
} from '../documentos.tokens';
import {
  ArquivoNaoEncontradoError,
  ErroProcessamentoDocumento,
  FalhaProcessamentoDocumento,
} from '../errors/documento-processamento.errors';
import type { DocumentScannerPort } from '../ports/document-scanner.port';
import type { DocumentStoragePort } from '../ports/document-storage.port';
import type { OcrProvider } from '../ports/ocr-provider';
import {
  classificarErroProcessamento,
  type ClassificacaoErro,
} from '../processamento/classificar-erro';
import { DocumentoConfiancaService } from '../services/documento-confianca.service';
import { DocumentoHashService } from '../services/documento-hash.service';
import { DocumentoLegibilidadeService } from '../services/documento-legibilidade.service';
import { DocumentoPaginaOcrService } from '../services/documento-pagina-ocr.service';
import { DocumentoPreparadorImagemService } from '../services/documento-preparador-imagem.service';
import { DocumentoRenderizadorPdfService } from '../services/documento-renderizador-pdf.service';
import { DocumentoTextoPdfService } from '../services/documento-texto-pdf.service';
import { DocumentoTimeoutService } from '../services/documento-timeout.service';

export type ProcessamentoDocumentoConfig = {
  /** Limite de tempo de cada etapa de leitura/OCR (DOCUMENTO_OCR_TIMEOUT_MS). */
  timeoutMs: number;
  /** Teto de memória por arquivo baixado do armazenamento. */
  tamanhoMaximoBytes: number;
};

export const PREFIXO_QUARENTENA = 'quarantine/';

/** Estados finais com problema: o documento não será reprocessado sozinho. */
const SITUACOES_SEM_NOVO_PROCESSAMENTO: ReadonlySet<string> = new Set([
  StatusDocumento.ILEGIVEL,
  StatusDocumento.FALHOU,
  StatusDocumento.REJEITADO,
]);

export type ProcessarDocumentoInput = {
  documentoId: string;
  versao: number;
  jobId: string;
  /** Começa em 1. */
  tentativa: number;
  maxTentativas: number;
  requestId?: string;
};

export type MotivoIgnorado =
  | 'DOCUMENTO_INEXISTENTE'
  | 'VERSAO_OBSOLETA'
  | 'REJEITADO'
  | 'JA_CONCLUIDO'
  | 'FALHA_ANTERIOR';

export type ResultadoProcessamento =
  | { resultado: 'CONCLUIDO'; status: StatusDocumento.LIDO | StatusDocumento.ILEGIVEL }
  | { resultado: 'REJEITADO' }
  | { resultado: 'DESCARTADO' }
  | { resultado: 'IGNORADO'; motivo: MotivoIgnorado };

type EtapaAvanco = {
  de: StatusDocumento;
  para: StatusDocumento;
  responsavel: ResponsavelTransicaoDocumento;
};

// Caminho que todo documento percorre até a leitura.
const CAMINHO_ATE_EXTRACAO: readonly EtapaAvanco[] = [
  {
    de: StatusDocumento.EM_QUARENTENA,
    para: StatusDocumento.VALIDADO,
    responsavel: 'ANTIVIRUS',
  },
  {
    de: StatusDocumento.VALIDADO,
    para: StatusDocumento.AGUARDANDO_PROCESSAMENTO,
    responsavel: 'SISTEMA',
  },
  {
    de: StatusDocumento.AGUARDANDO_PROCESSAMENTO,
    para: StatusDocumento.EXTRAINDO_TEXTO,
    responsavel: 'WORKER',
  },
];

export function montarStorageKeyDefinitiva(
  documento: Pick<DocumentoEntity, 'empresaId' | 'id' | 'versao'>,
): string {
  return `documentos/${documento.empresaId}/${documento.id}-v${documento.versao}`;
}

function limparTexto(texto: string): string {
  // O PostgreSQL não aceita o caractere NUL em colunas de texto.
  return texto.replaceAll('\u0000', '');
}

/**
 * Orquestra o processamento de um documento: segurança (quarentena, scan,
 * promoção), leitura de texto nativo, OCR das páginas que precisam, confiança,
 * ilegibilidade e persistência. Reutiliza os serviços dos Épicos 06 e 07.
 *
 * Regras:
 *  - nada pesado (download, OCR, renderização) roda dentro de transação;
 *  - toda gravação de resultado é condicional ao documento ainda ser a versão
 *    atual e estar em EXTRAINDO_TEXTO, então reexecutar, concorrer ou chegar
 *    atrasado nunca duplica nem sobrescreve resultado mais novo;
 *  - o retry fica só no BullMQ: aqui não há laço de tentativas.
 */
@Injectable()
export class ProcessarDocumentoUseCase {
  private readonly logger = new Logger(ProcessarDocumentoUseCase.name);

  constructor(
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(DOCUMENT_STORAGE) private readonly storage: DocumentStoragePort,
    @Inject(DOCUMENT_SCANNER) private readonly scanner: DocumentScannerPort,
    @Inject(OCR_PROVIDER) private readonly ocr: OcrProvider,
    @Inject(PROCESSAMENTO_DOCUMENTO_CONFIG)
    private readonly config: ProcessamentoDocumentoConfig,
    private readonly hashService: DocumentoHashService,
    private readonly textoPdf: DocumentoTextoPdfService,
    private readonly paginaOcr: DocumentoPaginaOcrService,
    private readonly renderizador: DocumentoRenderizadorPdfService,
    private readonly preparador: DocumentoPreparadorImagemService,
    private readonly confianca: DocumentoConfiancaService,
    private readonly legibilidade: DocumentoLegibilidadeService,
    private readonly timeout: DocumentoTimeoutService,
  ) {}

  async executar(
    input: ProcessarDocumentoInput,
  ): Promise<ResultadoProcessamento> {
    const documento = await this.unitOfWork.executar((repos) =>
      repos.documentos.buscarPorId(input.documentoId),
    );

    const ignorado = this.verificarSePodeProcessar(documento, input);

    if (ignorado) {
      this.logar('processamento_ignorado', input, { resultado: ignorado.resultado, ...(ignorado.resultado === 'IGNORADO' ? { motivo: ignorado.motivo } : {}) });

      return ignorado;
    }

    // verificarSePodeProcessar já garantiu que existe.
    const atual = documento as DocumentoEntity;

    await this.unitOfWork.executar(async (repos) => {
      await repos.processamentos.criar({
        documentoId: atual.id,
        versao: atual.versao,
        jobId: input.jobId,
      });

      await repos.processamentos.registrarTentativa(
        atual.id,
        input.tentativa,
        new Date(),
      );
    });

    try {
      return await this.processar(atual, input);
    } catch (erro) {
      const classificacao = classificarErroProcessamento(erro);
      const encerrada =
        classificacao.tipo === 'DEFINITIVA' ||
        input.tentativa >= input.maxTentativas;

      await this.registrarFalha(
        { documentoId: atual.id, versao: atual.versao },
        classificacao,
        encerrada,
        input,
      );

      throw new FalhaProcessamentoDocumento(classificacao, encerrada, erro);
    }
  }

  /**
   * Fecha o documento como FALHOU. Usado também pelo worker quando o BullMQ
   * desiste do job sem chamar o processador (ex.: job travado várias vezes).
   * Idempotente.
   */
  async registrarFalhaFinal(
    alvo: { documentoId: string; versao: number },
    classificacao: ClassificacaoErro,
    contexto: { jobId: string; requestId?: string; tentativa: number },
  ): Promise<void> {
    await this.registrarFalha(alvo, classificacao, true, {
      ...alvo,
      jobId: contexto.jobId,
      requestId: contexto.requestId,
      tentativa: contexto.tentativa,
      maxTentativas: contexto.tentativa,
    });
  }

  private verificarSePodeProcessar(
    documento: DocumentoEntity | null,
    input: ProcessarDocumentoInput,
  ): ResultadoProcessamento | null {
    if (!documento) {
      return { resultado: 'IGNORADO', motivo: 'DOCUMENTO_INEXISTENTE' };
    }

    if (documento.versao !== input.versao || !documento.atual) {
      return { resultado: 'IGNORADO', motivo: 'VERSAO_OBSOLETA' };
    }

    switch (documento.status) {
      case StatusDocumento.REJEITADO:
        return { resultado: 'IGNORADO', motivo: 'REJEITADO' };

      case StatusDocumento.LIDO:
      case StatusDocumento.ILEGIVEL:
        return { resultado: 'IGNORADO', motivo: 'JA_CONCLUIDO' };

      case StatusDocumento.FALHOU:
        return { resultado: 'IGNORADO', motivo: 'FALHA_ANTERIOR' };

      default:
        return null;
    }
  }

  private async processar(
    documento: DocumentoEntity,
    input: ProcessarDocumentoInput,
  ): Promise<ResultadoProcessamento> {
    const exigeVerificacao =
      documento.status === StatusDocumento.EM_QUARENTENA ||
      documento.storageKey.startsWith(PREFIXO_QUARENTENA);

    const destino = montarStorageKeyDefinitiva(documento);

    const { buffer, jaPromovido } = await this.obterArquivo(
      documento,
      destino,
    );

    if (this.hashService.calcularSha256(buffer) !== documento.sha256) {
      throw new ErroProcessamentoDocumento('DEFINITIVA', 'HASH_DIVERGENTE');
    }

    let statusAtual = documento.status;

    if (exigeVerificacao) {
      const scan = await this.scanner.verificar(buffer);

      if (!scan.seguro) {
        return this.rejeitar(documento, input);
      }

      if (!jaPromovido) {
        await this.storage.promoverQuarentena({
          storageKey: documento.storageKey,
          destinoStorageKey: destino,
        });
      }

      // Estado e nova storageKey mudam juntos, numa transação curta.
      const avancou = await this.unitOfWork.executar(async (repos) => {
        const ok = await this.avancarAteExtracao(repos, documento, statusAtual);

        if (ok) {
          await repos.documentos.atualizarStorageKey(documento.id, destino);
        }

        return ok;
      });

      if (!avancou) {
        return { resultado: 'DESCARTADO' };
      }
    } else if (statusAtual !== StatusDocumento.EXTRAINDO_TEXTO) {
      const avancou = await this.unitOfWork.executar((repos) =>
        this.avancarAteExtracao(repos, documento, statusAtual),
      );

      if (!avancou) {
        return { resultado: 'DESCARTADO' };
      }
    }

    statusAtual = StatusDocumento.EXTRAINDO_TEXTO;

    const paginas = await this.extrairPaginas(documento.mimeType, buffer);

    return this.persistirResultado(documento, paginas, input);
  }

  /** Procura primeiro na chave registrada; se o arquivo já foi movido, no destino. */
  private async obterArquivo(
    documento: DocumentoEntity,
    destino: string,
  ): Promise<{ buffer: Buffer; jaPromovido: boolean }> {
    const baixar = (storageKey: string) =>
      this.storage.baixar({
        storageKey,
        mimeType: documento.mimeType,
        tamanhoMaximoBytes: this.config.tamanhoMaximoBytes,
      });

    try {
      return {
        buffer: await baixar(documento.storageKey),
        jaPromovido: documento.storageKey === destino,
      };
    } catch (erro) {
      if (
        erro instanceof ArquivoNaoEncontradoError &&
        documento.storageKey !== destino
      ) {
        // Uma tentativa anterior moveu o arquivo e caiu antes de gravar.
        return { buffer: await baixar(destino), jaPromovido: true };
      }

      throw erro;
    }
  }

  private async avancarAteExtracao(
    repos: RepositoriosTransacionais,
    documento: DocumentoEntity,
    statusAtual: StatusDocumento,
  ): Promise<boolean> {
    const inicio = CAMINHO_ATE_EXTRACAO.findIndex(
      (etapa) => etapa.de === statusAtual,
    );

    if (inicio === -1) {
      return statusAtual === StatusDocumento.EXTRAINDO_TEXTO;
    }

    for (const etapa of CAMINHO_ATE_EXTRACAO.slice(inicio)) {
      if (!podeTransicionarDocumento(etapa.de, etapa.para, etapa.responsavel)) {
        throw new Error('Transição de documento não permitida.');
      }

      const ok = await repos.documentos.transicionarStatus({
        id: documento.id,
        versao: documento.versao,
        de: [etapa.de],
        para: etapa.para,
      });

      if (!ok) {
        return false;
      }
    }

    return true;
  }

  private async rejeitar(
    documento: DocumentoEntity,
    input: ProcessarDocumentoInput,
  ): Promise<ResultadoProcessamento> {
    const rejeitado = await this.unitOfWork.executar(async (repos) => {
      if (
        !podeTransicionarDocumento(
          StatusDocumento.EM_QUARENTENA,
          StatusDocumento.REJEITADO,
          'ANTIVIRUS',
        )
      ) {
        throw new Error('Transição de documento não permitida.');
      }

      const ok = await repos.documentos.transicionarStatus({
        id: documento.id,
        versao: documento.versao,
        de: [StatusDocumento.EM_QUARENTENA],
        para: StatusDocumento.REJEITADO,
      });

      if (!ok) {
        return false;
      }

      await repos.processamentos.concluir(documento.id, new Date());
      await repos.processamentos.registrarFalha(documento.id, {
        tipo: 'DEFINITIVA',
        codigo: 'ARQUIVO_REJEITADO',
      });

      return true;
    });

    this.logar('documento_rejeitado', input, { rejeitado });

    return rejeitado ? { resultado: 'REJEITADO' } : { resultado: 'DESCARTADO' };
  }

  private async extrairPaginas(
    mimeType: string,
    buffer: Buffer,
  ): Promise<PaginaProcessadaEntity[]> {
    if (mimeType === 'application/pdf') {
      return this.extrairPaginasPdf(buffer);
    }

    if (mimeType === 'image/png' || mimeType === 'image/jpeg') {
      const pagina = await this.executarComTimeout(() =>
        this.lerImagemPorOcr(1, buffer),
      );

      return [pagina];
    }

    throw new ErroProcessamentoDocumento('DEFINITIVA', 'TIPO_NAO_SUPORTADO');
  }

  private async extrairPaginasPdf(
    buffer: Buffer,
  ): Promise<PaginaProcessadaEntity[]> {
    const pdf = await this.executarComTimeout(() =>
      this.textoPdf.extrair(buffer),
    );

    const paginas: PaginaProcessadaEntity[] = [];

    // Uma página por vez: renderização e OCR são os maiores consumidores de memória.
    for (const pagina of this.paginaOcr.identificar(pdf.paginas)) {
      if (!pagina.precisaOcr) {
        paginas.push({
          numeroPagina: pagina.numeroPagina,
          origem: 'TEXTO_NATIVO',
          texto: limparTexto(pdf.paginas[pagina.numeroPagina - 1] ?? ''),
          confianca: null,
        });

        continue;
      }

      const lida = await this.executarComTimeout(async () => {
        const renderizada = await this.renderizador.renderizar(
          buffer,
          pagina.numeroPagina,
        );

        return this.lerImagemPorOcr(pagina.numeroPagina, renderizada.buffer);
      });

      paginas.push(lida);
    }

    return paginas;
  }

  private async lerImagemPorOcr(
    numeroPagina: number,
    imagem: Buffer,
  ): Promise<PaginaProcessadaEntity> {
    const preparada = await this.preparador.preparar(imagem);
    const resultado = await this.ocr.extrair(preparada);

    return {
      numeroPagina,
      origem: 'OCR',
      texto: limparTexto(resultado.texto),
      confianca: resultado.confianca,
    };
  }

  private executarComTimeout<T>(operacao: () => Promise<T>): Promise<T> {
    return this.timeout.executar(operacao(), this.config.timeoutMs);
  }

  private async persistirResultado(
    documento: DocumentoEntity,
    paginas: PaginaProcessadaEntity[],
    input: ProcessarDocumentoInput,
  ): Promise<ResultadoProcessamento> {
    const confiancaPorPagina = this.confianca.montar(
      paginas
        .filter((pagina) => pagina.origem === 'OCR' && pagina.confianca !== null)
        .map((pagina) => ({
          numeroPagina: pagina.numeroPagina,
          confianca: pagina.confianca as number,
        })),
    );

    const confiancaGeral = this.confianca.calcularGeral(confiancaPorPagina);

    const texto = paginas.map((pagina) => pagina.texto).join('\n');
    // Cartão CNPJ sem o número da empresa no texto não serve: pede outro.
    const cnpjDaEmpresa =
      documento.tipo === TipoDocumento.CARTAO_CNPJ
        ? (
            await this.unitOfWork.executar((repos) =>
              repos.empresas.buscarPorId(documento.empresaId),
            )
          )?.cnpj
        : undefined;
    const ilegivel =
      this.legibilidade.ehIlegivel(texto) ||
      (cnpjDaEmpresa !== undefined &&
        !this.legibilidade.temCnpj(texto, cnpjDaEmpresa));

    const statusFinal = ilegivel
      ? StatusDocumento.ILEGIVEL
      : StatusDocumento.LIDO;

    const usouOcr = paginas.some((pagina) => pagina.origem === 'OCR');
    const usouTextoNativo = paginas.some(
      (pagina) => pagina.origem === 'TEXTO_NATIVO',
    );

    const provedor =
      usouOcr && usouTextoNativo ? 'pdfjs+ocr' : usouOcr ? 'ocr' : 'pdfjs';

    // Única transação do fluxo: tudo ou nada, e só para a versão atual.
    const concluido = await this.unitOfWork.executar(async (repos) => {
      const ok = await repos.documentos.transicionarStatus({
        id: documento.id,
        versao: documento.versao,
        de: [StatusDocumento.EXTRAINDO_TEXTO],
        para: statusFinal,
      });

      if (!ok) {
        return false;
      }

      const agora = new Date();

      await repos.processamentos.salvarResultado({
        documentoId: documento.id,
        provedor,
        camposExtraidos: {
          quantidadePaginas: paginas.length,
          paginasOcr: paginas
            .filter((pagina) => pagina.origem === 'OCR')
            .map((pagina) => pagina.numeroPagina),
        },
        confiancaGeral,
        confiancaPorPagina,
        paginas,
        processadoEm: agora,
      });

      await repos.processamentos.concluir(documento.id, agora);

      if (ilegivel) {
        await this.solicitarCorrecaoDoCadastro(repos, documento, input);
      } else {
        await this.avancarCadastroAposLeitura(repos, documento, input);
      }

      return true;
    });

    if (!concluido) {
      // Outra execução terminou antes, ou saiu uma versão mais nova.
      this.logar('resultado_descartado', input, {});

      return { resultado: 'DESCARTADO' };
    }

    this.logar('processamento_concluido', input, {
      status: statusFinal,
      paginas: paginas.length,
    });

    return { resultado: 'CONCLUIDO', status: statusFinal };
  }

  /**
   * Quando os documentos obrigatórios atuais estão lidos, o cadastro é aprovado
   * e liberado na hora, sem fila do ADMIN. Se todos já terminaram mas algum
   * ficou ilegível ou falhou, volta para o MPE enviar de novo.
   */
  private async avancarCadastroAposLeitura(
    repos: RepositoriosTransacionais,
    documento: DocumentoEntity,
    input: ProcessarDocumentoInput,
  ): Promise<void> {
    const empresa = await repos.empresas.buscarPorId(documento.empresaId);

    if (!empresa || empresa.statusCadastro !== StatusCadastro.PROCESSANDO) {
      return;
    }

    const statusAnterior = empresa.statusCadastro;

    const atuais = (await repos.documentos.listarPorEmpresa(empresa.id)).filter(
      (item) => item.atual,
    );

    if (!todosOsTiposEnviados(atuais)) {
      return;
    }

    const pendencias = listarPendenciasDocumentos(atuais);

    const proximo =
      pendencias.length === 0
        ? StatusCadastro.APROVADO
        : pendencias.every((pendencia) =>
              SITUACOES_SEM_NOVO_PROCESSAMENTO.has(pendencia.situacao),
            )
          ? StatusCadastro.CORRECAO_NECESSARIA
          : null;

    if (
      proximo === null ||
      !podeTransicionarCadastro(empresa.statusCadastro, proximo, 'SISTEMA')
    ) {
      return;
    }

    const alterou = await repos.empresas.transicionarStatus({
      id: empresa.id,
      de: [StatusCadastro.PROCESSANDO],
      para: proximo,
    });

    if (!alterou) {
      return;
    }

    const aprovado = proximo === StatusCadastro.APROVADO;

    if (aprovado) {
      await repos.empresas.atualizarEstadoAcesso(empresa.id, EstadoAcesso.LIBERADO);
      const usuario = await repos.usuarios.buscarPorId(empresa.usuarioId);
      if (usuario && usuario.status !== StatusUsuario.ATIVO)
        await repos.usuarios.atualizarStatus(usuario.id, StatusUsuario.ATIVO);
    }

    await new AuditService(repos.auditorias).registrar({
      autorId: null,
      acao: aprovado
        ? AuditAction.CADASTRO_MPE_APROVADO
        : AuditAction.CORRECAO_SOLICITADA,
      recurso: AuditResource.EMPRESA,
      recursoId: empresa.id,
      requestId: input.requestId ?? input.jobId,
      motivo: aprovado ? null : 'Documento ilegível ou com falha.',
      antes: { statusCadastro: statusAnterior },
      depois: { statusCadastro: proximo },
      metadados: {
        origem: 'worker-documentos',
        ...(aprovado ? { aprovacao: 'automatica' } : {}),
      },
    });
  }

  private async solicitarCorrecaoDoCadastro(
    repos: RepositoriosTransacionais,
    documento: DocumentoEntity,
    input: ProcessarDocumentoInput,
  ): Promise<void> {
    const empresa = await repos.empresas.buscarPorId(documento.empresaId);

    if (
      !empresa ||
      !podeTransicionarCadastro(
        empresa.statusCadastro,
        StatusCadastro.CORRECAO_NECESSARIA,
        'SISTEMA',
      )
    ) {
      return;
    }

    const atualizada = await repos.empresas.atualizarStatus(
      empresa.id,
      StatusCadastro.CORRECAO_NECESSARIA,
    );

    await new AuditService(repos.auditorias).registrar({
      autorId: null,
      acao: AuditAction.CORRECAO_SOLICITADA,
      recurso: AuditResource.EMPRESA,
      recursoId: empresa.id,
      requestId: input.requestId ?? input.jobId,
      motivo: 'Documento ilegível.',
      antes: { statusCadastro: empresa.statusCadastro },
      depois: { statusCadastro: atualizada.statusCadastro },
      metadados: {
        origem: 'worker-documentos',
        documentoId: documento.id,
        versao: documento.versao,
        tipo: documento.tipo,
      },
    });
  }

  private async registrarFalha(
    alvo: { documentoId: string; versao: number },
    classificacao: ClassificacaoErro,
    encerrada: boolean,
    input: ProcessarDocumentoInput,
  ): Promise<void> {
    this.logar('processamento_falhou', input, {
      tipoFalha: classificacao.tipo,
      codigo: classificacao.codigo,
      encerrada,
    });

    try {
      await this.unitOfWork.executar(async (repos) => {
        if (encerrada) {
          const ok = await repos.documentos.transicionarStatus({
            id: alvo.documentoId,
            versao: alvo.versao,
            de: [StatusDocumento.EM_QUARENTENA, StatusDocumento.EXTRAINDO_TEXTO],
            para: StatusDocumento.FALHOU,
          });

          if (!ok) {
            // Já terminou de outro jeito (ex.: leitura concluída); não sobrescreve.
            return;
          }

          await repos.processamentos.concluir(alvo.documentoId, new Date());
        }

        await repos.processamentos.registrarFalha(alvo.documentoId, {
          tipo: classificacao.tipo,
          codigo: classificacao.codigo,
        });
      });
    } catch (erro) {
      // Não esconde a falha original: o job vai falhar de qualquer forma.
      this.logger.error(
        JSON.stringify({
          evento: 'registro_de_falha_nao_gravado',
          jobId: input.jobId,
          documentoId: alvo.documentoId,
          versao: alvo.versao,
          motivo: erro instanceof Error ? erro.name : 'desconhecido',
        }),
      );
    }
  }

  private logar(
    evento: string,
    input: ProcessarDocumentoInput,
    extra: Record<string, unknown>,
  ): void {
    // Só identificadores e códigos: nunca texto do documento ou dados pessoais.
    this.logger.log(
      JSON.stringify({
        evento,
        jobId: input.jobId,
        documentoId: input.documentoId,
        versao: input.versao,
        tentativa: input.tentativa,
        requestId: input.requestId,
        ...extra,
      }),
    );
  }
}

