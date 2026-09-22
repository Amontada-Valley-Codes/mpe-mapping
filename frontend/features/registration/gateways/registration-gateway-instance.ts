import {
  RegistrationGatewayError,
  type RegistrationGateway,
} from "@/features/registration/gateways/registration-gateway";

import { MockRegistrationGateway } from "@/features/registration/gateways/mock-registration-gateway";

function createUnavailableGateway(): RegistrationGateway {
  function unavailable(): Promise<never> {
    return Promise.reject(
      new RegistrationGatewayError(
        "SERVICE_UNAVAILABLE",
        "O serviço de cadastro ainda não está disponível.",
      ),
    );
  }

  return {
    getCurrent: unavailable,
    submitCnpj: unavailable,
    createRegistration: unavailable,
    confirmData: unavailable,
    submitCnaes: unavailable,
    submitMunicipios: unavailable,
    submitPreferencias: unavailable,
    goBack: unavailable,
    reset: unavailable,
  };
}

function createRegistrationGateway(): RegistrationGateway {
  const mockEnabled =
    process.env.NODE_ENV !== "production" &&
    process.env.NEXT_PUBLIC_USE_MOCK_REGISTRATION === "true";

  if (mockEnabled) {
    return new MockRegistrationGateway();
  }

  return createUnavailableGateway();
}

export const registrationGateway = createRegistrationGateway();
