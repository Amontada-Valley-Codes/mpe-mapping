"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  CnpjGatewayError,
  type CnpjCompany,
  type CnpjGateway,
  type CnpjGatewayErrorCode,
} from "@/features/registration/gateways/cnpj-gateway";

import { cnpjGateway } from "@/features/registration/gateways/cnpj-gateway-instance";

export type CnpjQueryFailure = {
  code: CnpjGatewayErrorCode | "UNKNOWN";
  message: string;
  retryAfterSeconds: number | undefined;
};

function getQueryFailure(error: unknown): CnpjQueryFailure {
  if (error instanceof CnpjGatewayError) {
    return {
      code: error.code,
      message: error.message,
      retryAfterSeconds: error.retryAfterSeconds,
    };
  }

  return {
    code: "UNKNOWN",
    message: "Não foi possível consultar o CNPJ. Tente novamente.",
    retryAfterSeconds: undefined,
  };
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export function useCnpjQuery(gateway: CnpjGateway = cnpjGateway) {
  const [company, setCompany] = useState<CnpjCompany | null>(null);

  const [loading, setLoading] = useState(false);

  const [failure, setFailure] = useState<CnpjQueryFailure | null>(null);

  const controllerRef = useRef<AbortController | null>(null);

  const requestIdRef = useRef(0);

  const consult = useCallback(
    async (cnpj: string): Promise<CnpjCompany | null> => {
      const requestId = requestIdRef.current + 1;

      requestIdRef.current = requestId;

      controllerRef.current?.abort();

      const controller = new AbortController();

      controllerRef.current = controller;

      setLoading(true);
      setFailure(null);
      setCompany(null);

      try {
        const result = await gateway.consult(cnpj, controller.signal);

        if (requestId !== requestIdRef.current) {
          return null;
        }

        setCompany(result);

        return result;
      } catch (queryError) {
        if (requestId !== requestIdRef.current || isAbortError(queryError)) {
          return null;
        }

        setFailure(getQueryFailure(queryError));

        throw queryError;
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);

          if (controllerRef.current === controller) {
            controllerRef.current = null;
          }
        }
      }
    },
    [gateway],
  );

  const reset = useCallback(() => {
    requestIdRef.current += 1;

    controllerRef.current?.abort();
    controllerRef.current = null;

    setCompany(null);
    setFailure(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      controllerRef.current?.abort();
    };
  }, []);

  return {
    company,
    loading,
    failure,
    consult,
    reset,
  };
}
