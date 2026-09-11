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
};