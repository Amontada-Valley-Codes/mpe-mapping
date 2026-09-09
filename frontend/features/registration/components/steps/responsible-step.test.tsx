import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ResponsibleStep } from "@/features/registration/components/steps/responsible-step";

async function fillValidForm(): Promise<void> {
  const user = userEvent.setup();

  await user.type(screen.getByLabelText("Nome completo"), "Maria da Silva");

  await user.type(screen.getByLabelText("E-mail"), "MARIA@EXEMPLO.COM");

  await user.type(screen.getByLabelText("Senha"), "Atlas123!");

  await user.type(screen.getByLabelText("Confirme a senha"), "Atlas123!");
}

describe("ResponsibleStep", () => {
  it("envia os dados válidos e normaliza o e-mail", async () => {
    const user = userEvent.setup();
    const onContinue = vi.fn().mockResolvedValue(undefined);

    render(<ResponsibleStep submitting={false} onContinue={onContinue} />);

    await fillValidForm();

    await user.click(
      screen.getByRole("button", {
        name: "Continuar",
      }),
    );

    await waitFor(() => {
      expect(onContinue).toHaveBeenCalledWith({
        responsavelNome: "Maria da Silva",
        email: "maria@exemplo.com",
        senha: "Atlas123!",
        confirmarSenha: "Atlas123!",
      });
    });
  });

  it("coloca foco no primeiro campo inválido", async () => {
    const user = userEvent.setup();

    render(<ResponsibleStep submitting={false} onContinue={vi.fn()} />);

    await user.click(
      screen.getByRole("button", {
        name: "Continuar",
      }),
    );

    expect(
      await screen.findByText("Informe o nome completo do responsável."),
    ).toBeInTheDocument();

    expect(screen.getByLabelText("Nome completo")).toHaveFocus();
  });

  it("rejeita senhas diferentes", async () => {
    const user = userEvent.setup();

    render(<ResponsibleStep submitting={false} onContinue={vi.fn()} />);

    await user.type(screen.getByLabelText("Nome completo"), "Maria da Silva");

    await user.type(screen.getByLabelText("E-mail"), "maria@exemplo.com");

    await user.type(screen.getByLabelText("Senha"), "Atlas123!");

    await user.type(
      screen.getByLabelText("Confirme a senha"),
      "OutraSenha123!",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Continuar",
      }),
    );

    expect(
      await screen.findByText("As senhas não são iguais."),
    ).toBeInTheDocument();
  });

  it("permite mostrar e ocultar a senha", async () => {
    const user = userEvent.setup();

    render(<ResponsibleStep submitting={false} onContinue={vi.fn()} />);

    const passwordInput = screen.getByLabelText("Senha");

    expect(passwordInput).toHaveAttribute("type", "password");

    await user.click(
      screen.getByRole("button", {
        name: "Mostrar senha",
      }),
    );

    expect(passwordInput).toHaveAttribute("type", "text");

    await user.click(
      screen.getByRole("button", {
        name: "Ocultar senha",
      }),
    );

    expect(passwordInput).toHaveAttribute("type", "password");
  });

  it("restaura apenas nome e e-mail", () => {
    render(
      <ResponsibleStep
        defaultName="Maria da Silva"
        defaultEmail="maria@exemplo.com"
        submitting={false}
        onContinue={vi.fn()}
      />,
    );

    expect(screen.getByLabelText("Nome completo")).toHaveValue(
      "Maria da Silva",
    );

    expect(screen.getByLabelText("E-mail")).toHaveValue("maria@exemplo.com");

    expect(screen.getByLabelText("Senha")).toHaveValue("");
    expect(screen.getByLabelText("Confirme a senha")).toHaveValue("");
  });

  it("exibe o erro retornado pelo gateway", () => {
    render(
      <ResponsibleStep
        submitting={false}
        error="Este e-mail já possui cadastro."
        onContinue={vi.fn()}
      />,
    );

    expect(
      screen.getByText("Este e-mail já possui cadastro."),
    ).toBeInTheDocument();
  });

  it("bloqueia o envio enquanto salva", () => {
    render(<ResponsibleStep submitting onContinue={vi.fn()} />);

    expect(
      screen.getByRole("button", {
        name: "Salvando...",
      }),
    ).toBeDisabled();
  });
});
