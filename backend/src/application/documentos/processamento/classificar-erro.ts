import { DocumentoTimeoutError } from '../services/documento-timeout.service';
import {
  ArquivoGrandeDemaisError,
  ArquivoNaoEncontradoError,
  ErroProcessamentoDocumento,
} from '../errors/documento-processamento.errors';
import type { TipoFalhaProcessamento } from '../../../domain/entities/processamento-documento.entity';

export type ClassificacaoErro = {
  tipo: TipoFalhaProcessamento;
  codigo: string;
};

const ERROS_PDF_DEFINITIVOS = new Set([
  'InvalidPDFException',
  'PasswordException',
  'FormatError',
  'MissingPDFException',
]);

const TRECHOS_IMAGEM_INVALIDA = [
  'unsupported image format',
  'corrupt',
  'Input buffer',
  'Input file',
  'VipsJpeg',
  'pngload',
];

/**
 * Decide se vale repetir. Regra: só é definitiva a falha que repetir não
 * resolve (arquivo inválido, ausente, adulterado). Todo o resto é tratado
 * como temporária: BullMQ repete com backoff e, se esgotar, o documento vai
 * para FALHOU.
 */
export function classificarErroProcessamento(
  erro: unknown,
): ClassificacaoErro {
  if (erro instanceof ErroProcessamentoDocumento) {
    return { tipo: erro.tipo, codigo: erro.codigo };
  }

  if (erro instanceof DocumentoTimeoutError) {
    return { tipo: 'TEMPORARIA', codigo: 'TIMEOUT_PROCESSAMENTO' };
  }

  if (erro instanceof ArquivoNaoEncontradoError) {
    return { tipo: 'DEFINITIVA', codigo: 'ARQUIVO_INDISPONIVEL' };
  }

  if (erro instanceof ArquivoGrandeDemaisError) {
    return { tipo: 'DEFINITIVA', codigo: 'ARQUIVO_MUITO_GRANDE' };
  }

  if (erro instanceof Error) {
    if (ERROS_PDF_DEFINITIVOS.has(erro.name)) {
      return { tipo: 'DEFINITIVA', codigo: 'PDF_INVALIDO' };
    }

    if (
      TRECHOS_IMAGEM_INVALIDA.some((trecho) => erro.message.includes(trecho))
    ) {
      return { tipo: 'DEFINITIVA', codigo: 'IMAGEM_INVALIDA' };
    }
  }

  return { tipo: 'TEMPORARIA', codigo: 'ERRO_TRANSITORIO' };
}

const MENSAGENS_SEGURAS: Record<string, string> = {
  HASH_DIVERGENTE: 'O arquivo armazenado não confere com o enviado.',
  PDF_INVALIDO: 'O PDF está corrompido, protegido por senha ou inválido.',
  IMAGEM_INVALIDA: 'A imagem está corrompida ou em formato inválido.',
  ARQUIVO_INDISPONIVEL: 'O arquivo não está mais disponível.',
  ARQUIVO_MUITO_GRANDE: 'O arquivo excede o tamanho permitido.',
  TIMEOUT_PROCESSAMENTO: 'A leitura do documento demorou mais que o limite.',
  DOCUMENTO_ILEGIVEL:
    'Não conseguimos ler o documento. Envie uma versão mais nítida.',
  ARQUIVO_REJEITADO: 'O arquivo foi recusado pela verificação de segurança.',
  JOB_TRAVADO: 'O processamento foi interrompido. Envie o documento novamente.',
  ERRO_TRANSITORIO:
    'Não foi possível ler o documento agora. Envie novamente ou aguarde.',
};

/** Texto que o frontend pode exibir. Códigos desconhecidos viram o genérico. */
export function mensagemSegura(codigo: string | null): string | null {
  if (!codigo) {
    return null;
  }

  return MENSAGENS_SEGURAS[codigo] ?? MENSAGENS_SEGURAS.ERRO_TRANSITORIO;
}
