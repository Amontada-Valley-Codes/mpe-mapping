import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { CnpjStep } from "@/features/registration/components/steps/cnpj-step";

describe("CnpjStep", () => {
  it("aplica a máscara enquanto o usuário digita", async () => {
    const user = userEvent.setup();

    render(<CnpjStep submitting={false} onContinue={vi.fn()} />);

    const input = screen.getByLabelText("CNPJ");

    await user.type(input, "11222333000181");

    expect(input).toHaveValue("11.222.333/0001-81");
  });

  it("envia somente os números do CNPJ", async () => {
    const user = userEvent.setup();
    const onContinue = vi.fn().mockResolvedValue(undefined);

    render(<CnpjStep submitting={false} onContinue={onContinue} />);

    await user.type(screen.getByLabelText("CNPJ"), "11222333000181");

    await user.click(
      screen.getByRole("button", {
        name: "Continuar",
      }),
    );

    await waitFor(() => {
      expect(onContinue).toHaveBeenCalledWith({
        cnpj: "11222333000181",
      });
    });
  });

  it("mostra erro e coloca foco no CNPJ inválido", async () => {
    const user = userEvent.setup();

    render(<CnpjStep submitting={false} onContinue={vi.fn()} />);

    const input = screen.getByLabelText("CNPJ");

    await user.type(input, "11111111111111");

    await user.click(
      screen.getByRole("button", {
        name: "Continuar",
      }),
    );

    expect(
      await screen.findByText("Informe um CNPJ válido."),
    ).toBeInTheDocument();

    expect(input).toHaveFocus();
  });

  it("exibe o erro retornado pelo gateway", () => {
    render(
      <CnpjStep
        submitting={false}
        error="Este CNPJ já possui cadastro."
        onContinue={vi.fn()}
      />,
    );

    expect(
      screen.getByText("Este CNPJ já possui cadastro."),
    ).toBeInTheDocument();
  });

  it("bloqueia o botão durante o envio", () => {
    render(<CnpjStep submitting onContinue={vi.fn()} />);

    expect(
      screen.getByRole("button", {
        name: "Consultando...",
      }),
    ).toBeDisabled();
  });
});
