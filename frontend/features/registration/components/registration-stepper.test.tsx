import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RegistrationStepper } from "@/features/registration/components/registration-stepper";

describe("RegistrationStepper", () => {
  it("renderiza as sete etapas", () => {
    render(<RegistrationStepper currentStep="INFORMAR_CNPJ" />);

    expect(screen.getByText("CNPJ")).toBeInTheDocument();
    expect(screen.getByText("Responsável")).toBeInTheDocument();
    expect(screen.getByText("Confirmação")).toBeInTheDocument();
    expect(screen.getByText("CNAEs")).toBeInTheDocument();
    expect(screen.getByText("Municípios")).toBeInTheDocument();
    expect(screen.getByText("Preferências")).toBeInTheDocument();
    expect(screen.getByText("Status")).toBeInTheDocument();

    expect(screen.getAllByRole("listitem")).toHaveLength(7);
  });

  it("exibe o progresso correspondente à etapa atual", () => {
    render(<RegistrationStepper currentStep="CONFIRMAR_DADOS" />);

    expect(
      screen.getByRole("progressbar", {
        name: "Progresso do cadastro",
      }),
    ).toHaveAttribute("aria-valuenow", "43");

    expect(screen.getByText("43%")).toBeInTheDocument();
  });

  it("marca a etapa atual com aria-current", () => {
    render(<RegistrationStepper currentStep="CONFIRMAR_DADOS" />);

    const confirmationStep = screen.getByText("Confirmação").closest("li");

    expect(confirmationStep).toHaveAttribute("aria-current", "step");

    expect(confirmationStep).toHaveAttribute("data-state", "current");
  });

  it("diferencia etapas concluídas e pendentes", () => {
    render(<RegistrationStepper currentStep="CONFIRMAR_DADOS" />);

    expect(screen.getByText("CNPJ").closest("li")).toHaveAttribute(
      "data-state",
      "completed",
    );

    expect(screen.getByText("CNAEs").closest("li")).toHaveAttribute(
      "data-state",
      "pending",
    );
  });

  it("chega a 100% na etapa de status", () => {
    render(<RegistrationStepper currentStep="ACOMPANHAR_STATUS" />);

    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "100",
    );
  });
});
