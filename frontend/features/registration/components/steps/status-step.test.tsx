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
  it("exibe o cadastro em análise", () => {
    render(<StatusStep snapshot={createSnapshot("EM_ANALISE")} />);

    expect(screen.getByText("Em análise")).toBeInTheDocument();

    expect(
      screen.getByText(/aguarda a análise da equipe responsável/i),
    ).toBeInTheDocument();
  });

  it("exibe o estado aprovado", () => {
    render(<StatusStep snapshot={createSnapshot("APROVADO")} />);

    expect(screen.getByText("Aprovado")).toBeInTheDocument();

    expect(
      screen.getByText(/empresa já pode acessar o Atlas/i),
    ).toBeInTheDocument();
  });

  it("exibe quando uma correção é necessária", () => {
    render(<StatusStep snapshot={createSnapshot("CORRECAO_NECESSARIA")} />);

    expect(screen.getByText("Correção necessária")).toBeInTheDocument();
  });

  it("exibe o estado rejeitado", () => {
    render(<StatusStep snapshot={createSnapshot("REJEITADO")} />);

    expect(screen.getByText("Rejeitado")).toBeInTheDocument();
  });

  it("possui acesso para a tela de login", () => {
    render(<StatusStep snapshot={createSnapshot("APROVADO")} />);

    expect(
      screen.getByRole("link", {
        name: "Ir para o login",
      }),
    ).toHaveAttribute("href", "/login");
  });
});
