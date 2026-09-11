export type PorteEmpresa = "ME" | "EPP";

export type Empresa = {
  id: string;
  razaoSocial: string;
  nomeFantasia: string;
  cnpj: string;
  municipio: string;
  setor: string;
  porte: PorteEmpresa;
  naturezaDespesa: string;
  valorRelacionado: number;

  latitude: number;
  longitude: number;
};