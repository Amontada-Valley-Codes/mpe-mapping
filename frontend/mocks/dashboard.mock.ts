import type {
  MunicipioDashboard,
  SetorDashboard,
} from "@/types/dashboard";

export const municipiosDashboardMock: MunicipioDashboard[] = [
  { municipio: "Fortaleza", total: 352 },
  { municipio: "Sobral", total: 178 },
  { municipio: "Juazeiro do Norte", total: 143 },
  { municipio: "Caucaia", total: 112 },
  { municipio: "Maracanaú", total: 98 },
];

export const setoresDashboardMock: SetorDashboard[] = [
  { setor: "Comércio", valor: 35 },
  { setor: "Serviços", valor: 28 },
  { setor: "Indústria", valor: 18 },
  { setor: "Alimentação", valor: 12 },
  { setor: "Outros", valor: 7 },
];