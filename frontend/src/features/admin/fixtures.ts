export type AdminCompany = {
  id: string;
  name: string;
  cnpj: string;
  city: string;
  size: "ME" | "EPP" | "Outros";
  status: string;
  reason: string;
  date: string;
  email: string;
  subscription: string;
};
export const adminCompanies: AdminCompany[] = [
  {
    id: "EMP-001",
    name: "Norte Tecnologia Ltda.",
    cnpj: "00.000.001/0001-00",
    city: "Belém / PA",
    size: "ME",
    status: "Revisão manual",
    reason: "Divergência entre razão social e documento enviado.",
    date: "2026-10-01",
    email: "norte@example.com",
    subscription: "Aguardando validação",
  },
  {
    id: "EMP-002",
    name: "Ponto Certo Suprimentos",
    cnpj: "00.000.002/0001-00",
    city: "Curitiba / PR",
    size: "EPP",
    status: "Aguardando correção",
    reason: "Documento de regularidade com data expirada.",
    date: "2026-09-30",
    email: "ponto@example.com",
    subscription: "Pendente",
  },
  {
    id: "EMP-003",
    name: "Horizonte Soluções Ltda.",
    cnpj: "00.000.003/0001-00",
    city: "Belo Horizonte / MG",
    size: "ME",
    status: "Validado automaticamente",
    reason: "Documentos consistentes na análise automática.",
    date: "2026-09-29",
    email: "horizonte@example.com",
    subscription: "Ativa",
  },
  {
    id: "EMP-004",
    name: "Conecta Serviços",
    cnpj: "00.000.004/0001-00",
    city: "Recife / PE",
    size: "Outros",
    status: "Revisão manual",
    reason: "Não foi possível confirmar os dados do representante.",
    date: "2026-10-02",
    email: "conecta@example.com",
    subscription: "Aguardando validação",
  },
  {
    id: "EMP-005",
    name: "Semente Alimentos",
    cnpj: "00.000.005/0001-00",
    city: "Goiânia / GO",
    size: "EPP",
    status: "Validado automaticamente",
    reason: "Documentos consistentes na análise automática.",
    date: "2026-09-28",
    email: "semente@example.com",
    subscription: "Ativa",
  },
];
export const adminUsers = [
  {
    id: "USR-001",
    name: "Marina Oliveira",
    email: "marina@example.com",
    role: "Empresa",
    status: "Ativo",
  },
  {
    id: "USR-002",
    name: "Rafael Santos",
    email: "rafael@example.com",
    role: "Gestor Público",
    status: "Ativo",
  },
  {
    id: "USR-003",
    name: "Camila Rocha",
    email: "camila@example.com",
    role: "Administrador",
    status: "Ativo",
  },
];
