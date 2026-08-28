export class RegistroDuplicadoError extends Error {
  constructor(
    message = "Já existe um registro com os dados informados.",
  ) {
    super(message);
    this.name = "RegistroDuplicadoError";
  }
}

export class RegistroNaoEncontradoError extends Error {
  constructor(
    message = "O registro solicitado não foi encontrado.",
  ) {
    super(message);
    this.name = "RegistroNaoEncontradoError";
  }
}

export class RelacionamentoInvalidoError extends Error {
  constructor(
    message = "A operação viola um relacionamento entre registros.",
  ) {
    super(message);
    this.name = "RelacionamentoInvalidoError";
  }
}