export type EnfileirarProcessamentoInput = {
  documentoId: string;
  versao: number;
  requestId?: string;
};

export interface FilaProcessamentoDocumentoPort {
  /**
   * Idempotente: enfileirar duas vezes o mesmo documento e versão não cria
   * dois jobs. Lança FilaIndisponivelError se o Redis não responder.
   */
  enfileirar(input: EnfileirarProcessamentoInput): Promise<void>;
}
