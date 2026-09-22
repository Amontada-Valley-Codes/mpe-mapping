import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  render,
  screen,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { RegistrationFlow } from "@/features/registration/components/registration-flow";

import { MockCnpjGateway } from "@/features/registration/gateways/mock-cnpj-gateway";

import { MockRegistrationGateway } from "@/features/registration/gateways/mock-registration-gateway";

// A etapa de municípios usa a lista real de /mpe-mapping/municipios (sem
// fallback de demonstração). Este teste cobre o fluxo do formulário, não a
// integração com a API — isso já é coberto pelos testes do próprio
// município.service — então a lista é isolada aqui com uma lista fixa.
vi.mock("@/features/municipalities/services/municipios.service", () => ({
  listarMunicipios: vi.fn().mockResolvedValue([
    {
      codigo_municipio: "057",
      nome_municipio: "Fortaleza",
      codigo_municipio_ibge: "2304400",
      codigo_municipio_geonames: "3399415",
    },
  ]),
}));

async function reachConfirmation(
  gateway: MockRegistrationGateway,
): Promise<void> {
  await gateway.submitCnpj({
    cnpj: "11.222.333/0001-81",
  });

  await gateway.createRegistration({
    cnpj: "11222333000181",
    responsavelNome: "Maria da Silva",
    email: "maria@exemplo.com",
    senha: "Atlas123!",
  });
}

describe("RegistrationFlow", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("realiza o fluxo completo do cadastro", async () => {
    const user = userEvent.setup();

    const gateway = new MockRegistrationGateway();

    const cnpjQueryGateway =
      new MockCnpjGateway({
        delayMs: 0,
      });

    render(
      <RegistrationFlow
        gateway={gateway}
        cnpjQueryGateway={cnpjQueryGateway}
      />,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Informe o CNPJ",
      }),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText("CNPJ"),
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

    await user.click(
      screen.getByRole("button", {
        name: "Confirmar e continuar",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Dados do responsável",
      }),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText("Nome completo"),
      "Maria da Silva",
    );

    await user.type(
      screen.getByLabelText("E-mail"),
      "maria@exemplo.com",
    );

    await user.type(
      screen.getByLabelText("Senha"),
      "Atlas123!",
    );

    await user.type(
      screen.getByLabelText("Confirme a senha"),
      "Atlas123!",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Continuar",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Confirme os dados",
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: "Confirmar dados",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Configure os CNAEs de interesse",
      }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("CNAE"), "4711302");
    await user.click(screen.getByRole("button", { name: "Adicionar" }));

    expect(screen.getByText("4711-3/02")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Continuar" }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Municípios de interesse",
      }),
    ).toBeInTheDocument();

    const checkboxFortaleza = await screen.findByRole("checkbox", {
      name: /Fortaleza/,
    });

    await user.click(checkboxFortaleza);

    await user.click(
      screen.getByRole("button", { name: "Continuar" }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Preferências de alertas",
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Enviar cadastro" }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Acompanhe o acesso da sua empresa",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByText("Pendente"),
    ).toBeInTheDocument();

    expect(
      screen.getByText(/aguarda a liberação de um administrador/i),
    ).toBeInTheDocument();
  });

  it("restaura a etapa devolvida pelo gateway", async () => {
    const firstGateway =
      new MockRegistrationGateway();

    await firstGateway.submitCnpj({
      cnpj: "11.222.333/0001-81",
    });

    const gatewayAfterRefresh =
      new MockRegistrationGateway();

    const cnpjQueryGateway =
      new MockCnpjGateway({
        delayMs: 0,
      });

    render(
      <RegistrationFlow
        gateway={gatewayAfterRefresh}
        cnpjQueryGateway={cnpjQueryGateway}
      />,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Dados do responsável",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("progressbar"),
    ).toHaveAttribute("aria-valuenow", "29");

    expect(
      screen.getByLabelText("Senha"),
    ).toHaveValue("");
  });

  it("volta para a etapa autorizada pelo gateway", async () => {
    const user = userEvent.setup();

    const gateway = new MockRegistrationGateway();

    const cnpjQueryGateway =
      new MockCnpjGateway({
        delayMs: 0,
      });

    await reachConfirmation(gateway);

    render(
      <RegistrationFlow
        gateway={gateway}
        cnpjQueryGateway={cnpjQueryGateway}
      />,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Confirme os dados",
      }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: "Voltar",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Dados do responsável",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText("Senha"),
    ).toHaveValue("");
  });
});
