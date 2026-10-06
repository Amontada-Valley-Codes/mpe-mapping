export interface CompanyRepository {
  findByCnpj(cnpj: string): Promise<unknown | null>;
}
