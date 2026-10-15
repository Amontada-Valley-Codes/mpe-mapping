export class CnpjNotFoundError extends Error {
  constructor() {
    super("CNPJ was not found.");
    this.name = "CnpjNotFoundError";
  }
}