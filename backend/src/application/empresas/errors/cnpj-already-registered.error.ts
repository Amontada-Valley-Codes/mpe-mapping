export class CnpjAlreadyRegisteredError extends Error {
  constructor() {
    super('Company with this CNPJ is already registered.');
    this.name = 'CnpjAlreadyRegisteredError';
  }
}
