import {
  act,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import {
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { CnpjStep } from "@/features/registration/components/steps/cnpj-step";

import type {
  CnpjCompany,
  CnpjGateway,
} from "@/features/registration/gateways/cnpj-gateway";

import { MockCnpjGateway } from "@/features/registration/gateways/mock-cnpj-gateway";

import type { CnpjStepInput } from "@/features/registration/types/registration";

type RenderStepOptions = {
  queryGateway?: CnpjGateway;
  onContinue?: (
    input: CnpjStepInput,
  ) => Promise<unknown>;
  submitting?: boolean;
  error?: string | null;
};

const COMPANY: CnpjCompany = {
  cnpj: "11222333000181",
  razaoSocial: "Empresa Exemplo LTDA",
  nomeFantasia: "Empresa Exemplo",
  situacaoCadastral: "ATIVA",
};

function renderStep(
  options: RenderStepOptions = {},
): void {
  const queryGateway =
    options.queryGateway ??
    new MockCnpjGateway({
      delayMs: 0,
    });

  const onContinue =
    options.onContinue ??
    ((input: CnpjStepInput) =>
      Promise.resolve(input));

  render(
    <CnpjStep
      submitting={options.submitting ?? false}
      error={options.error ?? null}
      queryGateway={queryGateway}
      onContinue={onContinue}
    />,
  );
}

describe("CnpjStep", () => {
  it("aplica a máscara enquanto o usuário digita", async () => {
    const user = userEvent.setup();

    renderStep();

    const input = screen.getByRole("textbox", {
      name: "CNPJ",
    });

    await user.type(input, "11222333000181");

    expect(input).toHaveValue(
      "11.222.333/0001-81",
    );
  });

  it("consulta e exibe os dados públicos", async () => {
    const user = userEvent.setup();

    const onContinue = vi.fn(
      async (input: CnpjStepInput) => input,
    );

    renderStep({
      onContinue,
    });

    await user.type(
      screen.getByRole("textbox", {
        name: "CNPJ",
      }),
      "11222333000181",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Consultar CNPJ",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Dados encontrados",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByText("Empresa Exemplo LTDA"),
    ).toBeInTheDocument();

    expect(
      screen.getByText("Empresa Exemplo"),
    ).toBeInTheDocument();

    expect(onContinue).not.toHaveBeenCalled();
  });

  it("avança somente depois da confirmação", async () => {
    const user = userEvent.setup();

    const onContinue = vi.fn(
      async (input: CnpjStepInput) => input,
    );

    renderStep({
      onContinue,
    });

    await user.type(
      screen.getByRole("textbox", {
        name: "CNPJ",
      }),
      "11222333000181",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Consultar CNPJ",
      }),
    );

    await screen.findByRole("heading", {
      name: "Dados encontrados",
    });

    await user.click(
      screen.getByRole("button", {
        name: "Confirmar e continuar",
      }),
    );

    await waitFor(() => {
      expect(onContinue).toHaveBeenCalledWith({
        cnpj: "11222333000181",
      });
    });
  });

  it("permite corrigir o CNPJ consultado", async () => {
    const user = userEvent.setup();

    renderStep();

    const input = screen.getByRole("textbox", {
      name: "CNPJ",
    });

    await user.type(input, "11222333000181");

    await user.click(
      screen.getByRole("button", {
        name: "Consultar CNPJ",
      }),
    );

    await screen.findByRole("heading", {
      name: "Dados encontrados",
    });

    expect(input).toBeDisabled();

    await user.click(
      screen.getByRole("button", {
        name: "Corrigir CNPJ",
      }),
    );

    await waitFor(() => {
      expect(input).toBeEnabled();
      expect(input).toHaveFocus();
    });
  });

  it("não consulta um CNPJ inválido", async () => {
    const user = userEvent.setup();

    const consult =
      vi.fn<CnpjGateway["consult"]>();

    const gateway: CnpjGateway = {
      consult,
    };

    renderStep({
      queryGateway: gateway,
    });

    const input = screen.getByRole("textbox", {
      name: "CNPJ",
    });

    await user.type(input, "123");

    await user.click(
      screen.getByRole("button", {
        name: "Consultar CNPJ",
      }),
    );

    await waitFor(() => {
      expect(input).toHaveFocus();
    });

    expect(consult).not.toHaveBeenCalled();
  });

  it("exibe quando o CNPJ não é encontrado", async () => {
    const user = userEvent.setup();

    const gateway = new MockCnpjGateway({
      delayMs: 0,
      scenario: "not-found",
    });

    renderStep({
      queryGateway: gateway,
    });

    const input = screen.getByRole("textbox", {
      name: "CNPJ",
    });

    await user.type(input, "11222333000181");

    await user.click(
      screen.getByRole("button", {
        name: "Consultar CNPJ",
      }),
    );

    expect(
      await screen.findByText(
        "Não encontramos uma empresa vinculada a este CNPJ.",
      ),
    ).toBeInTheDocument();

    expect(input).toHaveFocus();

    expect(
      screen.getByRole("button", {
        name: "Consultar novamente",
      }),
    ).toBeInTheDocument();
  });

  it("bloqueia novas consultas durante o limite", async () => {
    const user = userEvent.setup();

    const gateway = new MockCnpjGateway({
      delayMs: 0,
      scenario: "rate-limit",
    });

    renderStep({
      queryGateway: gateway,
    });

    await user.type(
      screen.getByRole("textbox", {
        name: "CNPJ",
      }),
      "11222333000181",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Consultar CNPJ",
      }),
    );

    expect(
      await screen.findByText(
        /uma nova tentativa será permitida/i,
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Aguarde 30s",
      }),
    ).toBeDisabled();
  });

  it("exibe o skeleton durante a consulta", async () => {
    const user = userEvent.setup();

    let resolveRequest!: (
      company: CnpjCompany,
    ) => void;

    const gateway: CnpjGateway = {
      consult: () =>
        new Promise<CnpjCompany>((resolve) => {
          resolveRequest = resolve;
        }),
    };

    renderStep({
      queryGateway: gateway,
    });

    await user.type(
      screen.getByRole("textbox", {
        name: "CNPJ",
      }),
      "11222333000181",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Consultar CNPJ",
      }),
    );

    expect(
      screen.getByRole("status", {
        name: "Consultando dados empresariais",
      }),
    ).toBeInTheDocument();

    await act(async () => {
      resolveRequest(COMPANY);
    });

    expect(
      await screen.findByRole("heading", {
        name: "Dados encontrados",
      }),
    ).toBeInTheDocument();
  });
});