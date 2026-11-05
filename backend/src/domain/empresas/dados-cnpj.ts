export type DadosCnpj = {
  cnpj: string;
  razaoSocial: string;
  nomeFantasia?: string;
  situacaoCadastral?: string;
  endereco?: {
    cep?: string;
    logradouro?: string;
    numero?: string;
    bairro?: string;
    municipio?: string;
    uf?: string;
  };
  socios?: Array<{
    nome: string;
    qualificacao?: string;
  }>;
  consultadoEm: Date;
};
