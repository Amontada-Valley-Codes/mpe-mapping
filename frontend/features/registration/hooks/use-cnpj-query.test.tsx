import { act, renderHook } from "@testing-library/react";

import { describe, expect, it, vi } from "vitest";

import {
  CnpjGatewayError,
  type CnpjCompany,
  type CnpjGateway,
} from "@/features/registration/gateways/cnpj-gateway";

import { MockCnpjGateway } from "@/features/registration/gateways/mock-cnpj-gateway";

import { useCnpjQuery } from "@/features/registration/hooks/use-cnpj-query";

const FIRST_COMPANY: CnpjCompany = {
  cnpj: "11222333000181",
  razaoSocial: "Primeira Empresa LTDA",
  nomeFantasia: "Primeira Empresa",
  situacaoCadastral: "ATIVA",
};

const SECOND_COMPANY: CnpjCompany = {
  cnpj: "33444555000100",
  razaoSocial: "Segunda Empresa LTDA",
  nomeFantasia: "Segunda Empresa",
  situacaoCadastral: "ATIVA",
};

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return {
    promise,
    resolve,
    reject,
  };
}

describe("useCnpjQuery", () => {
  it("consulta e armazena os dados da empresa", async () => {
    const gateway = new MockCnpjGateway({
      delayMs: 0,
    });

    const { result } = renderHook(() => useCnpjQuery(gateway));

    await act(async () => {
      await result.current.consult("11.222.333/0001-81");
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.failure).toBeNull();

    expect(result.current.company).toMatchObject({
      cnpj: "11222333000181",
      razaoSocial: "Empresa Exemplo LTDA",
    });
  });

  it("mapeia os erros conhecidos do gateway", async () => {
    const gateway = new MockCnpjGateway({
      delayMs: 0,
      scenario: "not-found",
    });

    const { result } = renderHook(() => useCnpjQuery(gateway));

    let request!: Promise<CnpjCompany | null>;

    act(() => {
      request = result.current.consult("11.222.333/0001-81");
    });

    await act(async () => {
      await expect(request).rejects.toBeInstanceOf(CnpjGatewayError);
    });

    expect(result.current.failure).toMatchObject({
      code: "CNPJ_NAO_ENCONTRADO",
      message: "Não encontramos uma empresa vinculada a este CNPJ.",
    });
  });

  it("impede que uma resposta antiga substitua a nova", async () => {
    const firstRequest = createDeferred<CnpjCompany>();
    const secondRequest = createDeferred<CnpjCompany>();

    const gateway: CnpjGateway = {
      consult: vi
        .fn()
        .mockReturnValueOnce(firstRequest.promise)
        .mockReturnValueOnce(secondRequest.promise),
    };

    const { result } = renderHook(() => useCnpjQuery(gateway));

    let firstConsult!: Promise<CnpjCompany | null>;
    let secondConsult!: Promise<CnpjCompany | null>;

    act(() => {
      firstConsult = result.current.consult(FIRST_COMPANY.cnpj);
    });

    act(() => {
      secondConsult = result.current.consult(SECOND_COMPANY.cnpj);
    });

    await act(async () => {
      secondRequest.resolve(SECOND_COMPANY);
      await secondConsult;
    });

    expect(result.current.company).toEqual(SECOND_COMPANY);

    await act(async () => {
      firstRequest.resolve(FIRST_COMPANY);
      await firstConsult;
    });

    expect(result.current.company).toEqual(SECOND_COMPANY);
  });

  it("cancela a consulta quando o estado é reiniciado", async () => {
    const gateway = new MockCnpjGateway({
      delayMs: 1_000,
    });

    const { result } = renderHook(() => useCnpjQuery(gateway));

    let request!: Promise<CnpjCompany | null>;

    act(() => {
      request = result.current.consult("11.222.333/0001-81");
    });

    act(() => {
      result.current.reset();
    });

    await expect(request).resolves.toBeNull();

    expect(result.current.company).toBeNull();
    expect(result.current.failure).toBeNull();
    expect(result.current.loading).toBe(false);
  });
});
