import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusStep } from "@/features/registration/components/steps/status-step";

import type {
  RegistrationSnapshot,
  RegistrationStatus,
} from "@/features/registration/types/registration";

function createSnapshot(status: RegistrationStatus): RegistrationSnapshot {
  return {
    empresaId: "empresa_mock_001",
    statusCadastro: status,
    proximaEtapa: "ACOMPANHAR_STATUS",
    dados: {
      cnpj: "11222333000181",
      razaoSocial: "Empresa Exemplo LTDA",
      nomeFantasia: "Empresa Exemplo",
      situacaoCadastral: "ATIVA",
      responsavelNome: "Maria da Silva",
      email: "maria@exemplo.com",
    },
  };
}

describe("StatusStep", () => {
  it("exibe o cadastro pendente e explica que a decisão é administrativa", () => {
    render(<StatusStep snapshot={createSnapshot("PENDENTE")} />);

    expect(screen.getByText("Pendente")).toBeInTheDocument();

    expect(
      screen.getByText(/aguarda a liberação de um administrador/i),
    ).toBeInTheDocument();
  });

  it("exibe o estado liberado", () => {
    render(<StatusStep snapshot={createSnapshot("LIBERADO")} />);

    expect(screen.getByText("Liberado")).toBeInTheDocument();

    expect(screen.getByText(/acesso está liberado/i)).toBeInTheDocument();
  });

  it("exibe o estado suspenso", () => {
    render(<StatusStep snapshot={createSnapshot("SUSPENSO")} />);

    expect(screen.getByText("Suspenso")).toBeInTheDocument();

    expect(screen.getByText(/foi suspenso por decisão administrativa/i)).toBeInTheDocument();
  });

  it("trata rascunho residual como pendente, nunca como aprovação automática", () => {
    render(<StatusStep snapshot={createSnapshot("RASCUNHO")} />);

    expect(screen.getByText("Pendente")).toBeInTheDocument();
  });

  it("deixa claro que a empresa nunca altera o próprio status", () => {
    render(<StatusStep snapshot={createSnapshot("PENDENTE")} />);

    expect(
      screen.getByText(/nunca altera seu próprio status/i),
    ).toBeInTheDocument();
  });

  it("possui acesso para a tela de login", () => {
    render(<StatusStep snapshot={createSnapshot("LIBERADO")} />);

    expect(
      screen.getByRole("link", {
        name: "Ir para o login",
      }),
    ).toHaveAttribute("href", "/login");
  });
});
