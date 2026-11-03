import type { DocumentoEntity } from '../entities/documento.entity';
import { StatusDocumento, TipoDocumento } from '../enums';

/** Os quatro documentos exigidos no cadastro da MPE. */
export const TIPOS_DOCUMENTO_OBRIGATORIOS: readonly TipoDocumento[] = [
  TipoDocumento.CARTAO_CNPJ,
  TipoDocumento.CONTRATO_SOCIAL,
  TipoDocumento.COMPROVANTE_ENDERECO,
  TipoDocumento.DOCUMENTO_SOCIO,
];

export type PendenciaDocumentoObrigatorio = {
  tipo: TipoDocumento;
  /** AUSENTE ou o status em que a versão atual está. */
  situacao: 'AUSENTE' | StatusDocumento;
};

/**
 * Pendências que impedem a aprovação: um tipo sem versão atual, ou com a versão
 * atual ainda não lida (em processamento, ilegível, falha ou rejeitada).
 */
export function listarPendenciasDocumentos(
  documentosAtuais: readonly DocumentoEntity[],
): PendenciaDocumentoObrigatorio[] {
  const pendencias: PendenciaDocumentoObrigatorio[] = [];

  for (const tipo of TIPOS_DOCUMENTO_OBRIGATORIOS) {
    const atual = documentosAtuais.find(
      (documento) => documento.tipo === tipo && documento.atual,
    );

    if (!atual) {
      pendencias.push({ tipo, situacao: 'AUSENTE' });
    } else if (atual.status !== StatusDocumento.LIDO) {
      pendencias.push({ tipo, situacao: atual.status });
    }
  }

  return pendencias;
}

export function todosOsTiposEnviados(
  documentosAtuais: readonly DocumentoEntity[],
): boolean {
  return TIPOS_DOCUMENTO_OBRIGATORIOS.every((tipo) =>
    documentosAtuais.some(
      (documento) => documento.tipo === tipo && documento.atual,
    ),
  );
}
