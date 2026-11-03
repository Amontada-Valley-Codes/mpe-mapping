export type RegistrarConsultaCnpjInput = {
  empresaId: string;
  provedor: string;
  dadosNormalizados: unknown;
  respostaHash?: string | null;
  sucesso: boolean;
  erroCodigo?: string | null;
  consultadoEm?: Date;
};

export interface ConsultaCnpjRepository {
  registrar(
    input: RegistrarConsultaCnpjInput,
  ): Promise<void>;

  buscarUltimaPorEmpresa(
    empresaId: string,
  ): Promise<RegistrarConsultaCnpjInput | null>;
}
