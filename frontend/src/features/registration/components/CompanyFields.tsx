/** Campos do cadastro da Empresa (o formulário fica em CompanyRegistrationForm). */
export type CompanyFields = {
  responsavelNome: string;
  email: string;
  senha: string;
  confirmarSenha: string;
  cnpj: string;
  name: string;
  tradeName: string;
  phone: string;
  area: string;
  activities: string;
  cnae: string;
  city: string;
  state: string;
  size: "ME" | "EPP" | "Outros";
};
