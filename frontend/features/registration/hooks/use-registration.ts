"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  RegistrationGatewayError,
  type RegistrationGateway,
} from "@/features/registration/gateways/registration-gateway";

import { registrationGateway } from "@/features/registration/gateways/registration-gateway-instance";

import type {
  CnaesStepInput,
  CnpjStepInput,
  MunicipiosStepInput,
  PreferenciasStepInput,
  RegistrationSnapshot,
  ResponsibleStepInput,
} from "@/features/registration/types/registration";

function getRegistrationErrorMessage(error: unknown): string {
  if (error instanceof RegistrationGatewayError) {
    return error.message;
  }

  return "Não foi possível continuar o cadastro. Tente novamente.";
}

export function useRegistration(
  gateway: RegistrationGateway = registrationGateway,
) {
  const [snapshot, setSnapshot] =
    useState<RegistrationSnapshot | null>(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    gateway
      .getCurrent()
      .then((currentSnapshot) => {
        if (!active) {
          return;
        }

        setSnapshot(currentSnapshot);
        setError(null);
      })
      .catch((currentError: unknown) => {
        if (!active) {
          return;
        }

        setError(
          getRegistrationErrorMessage(currentError),
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [gateway]);

  const execute = useCallback(
    async (
      operation: () => Promise<RegistrationSnapshot>,
    ): Promise<RegistrationSnapshot> => {
      setSubmitting(true);
      setError(null);

      try {
        const nextSnapshot = await operation();

        setSnapshot(nextSnapshot);

        return nextSnapshot;
      } catch (operationError) {
        setError(
          getRegistrationErrorMessage(operationError),
        );

        throw operationError;
      } finally {
        setSubmitting(false);
      }
    },
    [],
  );

  const submitCnpj = useCallback(
    (input: CnpjStepInput) => {
      return execute(() => gateway.submitCnpj(input));
    },
    [execute, gateway],
  );

  const submitResponsible = useCallback(
    (input: ResponsibleStepInput) => {
      return execute(() => {
        const cnpj = snapshot?.dados.cnpj;

        if (!cnpj) {
          throw new RegistrationGatewayError(
            "SESSION_EXPIRED",
            "Sua sessão de cadastro expirou. Comece novamente.",
          );
        }

        return gateway.createRegistration({
          cnpj,
          responsavelNome: input.responsavelNome,
          email: input.email,
          senha: input.senha,
        });
      });
    },
    [execute, gateway, snapshot],
  );

  const confirmData = useCallback(() => {
    return execute(() => gateway.confirmData());
  }, [execute, gateway]);

  const submitCnaes = useCallback(
    (input: CnaesStepInput) => {
      return execute(() => gateway.submitCnaes(input));
    },
    [execute, gateway],
  );

  const submitMunicipios = useCallback(
    (input: MunicipiosStepInput) => {
      return execute(() => gateway.submitMunicipios(input));
    },
    [execute, gateway],
  );

  const submitPreferencias = useCallback(
    (input: PreferenciasStepInput) => {
      return execute(() => gateway.submitPreferencias(input));
    },
    [execute, gateway],
  );

  const goBack = useCallback(async () => {
    setSubmitting(true);
    setError(null);

    try {
      const previousSnapshot = await gateway.goBack();

      setSnapshot(previousSnapshot);

      return previousSnapshot;
    } catch (backError) {
      setError(getRegistrationErrorMessage(backError));

      throw backError;
    } finally {
      setSubmitting(false);
    }
  }, [gateway]);

  const restart = useCallback(async () => {
    setSubmitting(true);
    setError(null);

    try {
      await gateway.reset();
      setSnapshot(null);
    } catch (restartError) {
      setError(
        getRegistrationErrorMessage(restartError),
      );

      throw restartError;
    } finally {
      setSubmitting(false);
    }
  }, [gateway]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    snapshot,
    currentStep:
      snapshot?.proximaEtapa ?? "INFORMAR_CNPJ",
    loading,
    submitting,
    error,
    submitCnpj,
    submitResponsible,
    confirmData,
    submitCnaes,
    submitMunicipios,
    submitPreferencias,
    goBack,
    restart,
    clearError,
  };
}
