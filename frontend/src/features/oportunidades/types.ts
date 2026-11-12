export type Opportunity = {
  id: string;
  number: string;
  title: string;
  agency: string;
  city: string;
  state: string;
  category: string;
  status: "Aberta" | "Em análise" | "Encerrada";
  modality: string;
  value: number;
  published: string;
  opening: string;
  compatibility?: "Alta" | "Compatível";
  reason?: string;
  description: string;
  requirements: string[];
  items: { name: string; quantity: number; unit: string }[];
  documents: { name: string; url?: string }[];
  sourceUrl?: string;
  /** Portal de onde veio o registro. */
  source?: "PNCP" | "TCE-CE";
  /** Valor pelo qual a compra saiu (homologado), quando a fonte informa. */
  awardedValue?: number;
  /** Suspensa pelo órgão: não aceita proposta enquanto durar. */
  suspended?: boolean;
  /** Dia (AAAA-MM-DD) em que o envio de propostas abre, quando a fonte informa. */
  proposalsFrom?: string;
  /** Hora (HH:MM) em que o prazo do dia `opening` acaba, quando a fonte informa. */
  closingTime?: string;
  /** Dados da contratação como vieram da fonte, em grupos por assunto. */
  facts?: { title: string; rows: [string, string][] }[];
};
