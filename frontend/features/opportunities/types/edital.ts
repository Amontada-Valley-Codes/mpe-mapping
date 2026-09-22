export type CamadaCorrespondencia =
  | "CNAE_ITEM"
  | "MAPEAMENTO_DIVISAO_GRUPO"
  | "PALAVRA_CHAVE";

export const ROTULO_CAMADA_CORRESPONDENCIA: Record<CamadaCorrespondencia, string> = {
  CNAE_ITEM: "CNAE do item",
  MAPEAMENTO_DIVISAO_GRUPO: "Mapeamento de divisão/grupo",
  PALAVRA_CHAVE: "Palavra-chave",
};

export type Edital = {
  id: string;
  titulo: string;
  orgao: string;
  modalidade: string;
  categoria: string;
  municipio: string;
  status: string;

  valorEstimado: number;
  publicadoEm: string;
  prazoEntrega: string;

  descricao: string;
  objeto: string;
  requisitos: string[];
  documentos: string[];
  contato: string;
  observacoes: string;

  compatibilidade?: number;

  /**
   * Camada do matching CNAE × PNCP que originou esta oportunidade (ERS
   * Seção 19). Toda oportunidade registra a camada e o nível de
   * confiança — nunca uma correspondência inventada sem origem clara.
   */
  camadaCorrespondencia?: CamadaCorrespondencia;
  /** Confiança da correspondência (0-100), associada à camada acima. */
  confiancaCorrespondencia?: number;
};