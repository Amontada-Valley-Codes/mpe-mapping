/**
 * Identificador determinístico do job: o mesmo documento e versão sempre geram
 * o mesmo id, então o BullMQ ignora o segundo enfileiramento. Versões
 * diferentes geram jobs diferentes.
 *
 * Formato: documento:{documentoId}:v{versao}. O BullMQ só aceita ":" no id
 * quando ele tem exatamente 3 partes, o que vale para este formato (os ids de
 * documento são cuid, sem ":").
 */
export function montarJobIdDocumento(
  documentoId: string,
  versao: number,
): string {
  if (!documentoId || documentoId.includes(':')) {
    throw new Error('documentoId inválido para o jobId.');
  }

  if (!Number.isInteger(versao) || versao < 1) {
    throw new Error('Versão inválida para o jobId.');
  }

  return `documento:${documentoId}:v${versao}`;
}
