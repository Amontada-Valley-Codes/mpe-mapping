export class CnpjInvalidError extends Error {
  constructor() {
    super('CNPJ is invalid.');
    this.name = 'CnpjInvalidError';
  }
}
