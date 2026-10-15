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
};
