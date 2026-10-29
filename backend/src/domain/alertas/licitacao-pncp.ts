/** Licitação do PNCP já no formato interno (a Task do cliente converte o JSON da rota). */
export type LicitacaoPncp = {
  /** Chave estável da oportunidade. Ex.: 07954480000179-1-025006/2026 */
  numeroControlePncp: string;
  objeto: string;
  orgaoNome: string;
  municipioNome: string;
  uf: string;
  /** Código IBGE do município, 7 dígitos. */
  codigoIbge: string;
  modalidadeNome: string;
  valorEstimado: number | null;
  /** Preenchido quando a licitação já foi homologada, ou seja, concluída. */
  valorHomologado: number | null;
  dataPublicacao: Date;
  /** Prazo final para propostas. Nulo nas contratações em que o PNCP não informa. */
  dataEncerramentoProposta: Date | null;
  linkProcesso: string | null;
};
