import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ConfirmationStep } from "@/features/registration/components/steps/confirmation-step";

import type { RegistrationSnapshot } from "@/features/registration/types/registration";

const snapshot: RegistrationSnapshot = {
  empresaId: "empresa_mock_001",
  statusCadastro: "RASCUNHO",
  proximaEtapa: "CONFIRMAR_DADOS",
  dados: {
    cnpj: "11222333000181",
    razaoSocial: "Empresa Exemplo LTDA",
    nomeFantasia: "Empresa Exemplo",
    situacaoCadastral: "ATIVA",
    responsavelNome: "Maria da Silva",
    email: "maria@exemplo.com",
  },
};

describe("ConfirmationStep", () => {
  it("exibe somente os dados seguros", () => {
    render(
      <ConfirmationStep
        snapshot={snapshot}
        submitting={false}
        onBack={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(screen.getByText("11.222.333/0001-81")).toBeInTheDocument();

    expect(screen.getByText("Empresa Exemplo LTDA")).toBeInTheDocument();

    expect(screen.getByText("Maria da Silva")).toBeInTheDocument();

    expect(screen.getByText("maria@exemplo.com")).toBeInTheDocument();

    expect(screen.queryByText("Atlas123!")).not.toBeInTheDocument();
  });

  it("solicita a confirmação dos dados", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn().mockResolvedValue(undefined);

    render(
      <ConfirmationStep
        snapshot={snapshot}
        submitting={false}
        onBack={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    await user.click(
      screen.getByRole("button", {
        name: "Confirmar dados",
      }),
    );

    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledOnce();
    });
  });

  it("solicita o retorno pelo gateway", async () => {
    const user = userEvent.setup();
    const onBack = vi.fn().mockResolvedValue(undefined);

    render(
      <ConfirmationStep
        snapshot={snapshot}
        submitting={false}
        onBack={onBack}
        onConfirm={vi.fn()}
      />,
    );

    await user.click(
      screen.getByRole("button", {
        name: "Voltar",
      }),
    );

    await waitFor(() => {
      expect(onBack).toHaveBeenCalledOnce();
    });
  });

  it("bloqueia as ações durante a requisição", () => {
    render(
      <ConfirmationStep
        snapshot={snapshot}
        submitting
        onBack={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", {
        name: "Voltar",
      }),
    ).toBeDisabled();

    expect(
      screen.getByRole("button", {
        name: "Confirmando...",
      }),
    ).toBeDisabled();
  });

  it("exibe erros retornados pelo gateway", () => {
    render(
      <ConfirmationStep
        snapshot={snapshot}
        submitting={false}
        error="Não foi possível confirmar os dados."
        onBack={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(
      screen.getByText("Não foi possível confirmar os dados."),
    ).toBeInTheDocument();
  });
});
