import {
  CnpjGatewayError,
  type CnpjCompany,
  type CnpjGateway,
} from "@/features/registration/gateways/cnpj-gateway";

import { MockCnpjGateway } from "@/features/registration/gateways/mock-cnpj-gateway";

class UnavailableCnpjGateway implements CnpjGateway {
  async consult(): Promise<CnpjCompany> {
    throw new CnpjGatewayError(
      "SERVICO_CNPJ_INDISPONIVEL",
      "A consulta de CNPJ ainda não está disponível.",
    );
  }
}

const useMockCnpj =
  process.env.NODE_ENV !== "production" &&
  process.env.NEXT_PUBLIC_USE_MOCK_REGISTRATION === "true";

export const cnpjGateway: CnpjGateway = useMockCnpj
  ? new MockCnpjGateway()
  : new UnavailableCnpjGateway();
