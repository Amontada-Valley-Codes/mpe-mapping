export type KpiDashboard = {
  titulo: string;
  valor: string;
  indicador?: string;
  descricao: string;
};

export type MunicipioDashboard = {
  municipio: string;
  total: number;
};

export type SetorDashboard = {
  setor: string;
  valor: number;
};