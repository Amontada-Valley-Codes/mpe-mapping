import {
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import {
  render,
  screen,
} from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { RegistrationFlow } from "@/features/registration/components/registration-flow";

import { MockCnpjGateway } from "@/features/registration/gateways/mock-cnpj-gateway";

import { MockRegistrationGateway } from "@/features/registration/gateways/mock-registration-gateway";

import type { UploadRegistrationDocumentInput } from "@/features/registration/types/registration";

type RegistrationDocuments = [
  UploadRegistrationDocumentInput,
  UploadRegistrationDocumentInput,
  UploadRegistrationDocumentInput,
  UploadRegistrationDocumentInput,
];

function createDocuments(): RegistrationDocuments {
  return [
    {
      tipo: "CARTAO_CNPJ",
      arquivo: new File(
        ["cartao"],
        "cartao.pdf",
        {
          type: "application/pdf",
        },
      ),
    },
    {
      tipo: "CONTRATO_SOCIAL",
      arquivo: new File(
        ["contrato"],
        "contrato.pdf",
        {
          type: "application/pdf",
        },
      ),
    },
    {
      tipo: "COMPROVANTE_ENDERECO",
      arquivo: new File(
        ["comprovante"],
        "comprovante.pdf",
        {
          type: "application/pdf",
        },
      ),
    },
    {
      tipo: "DOCUMENTO_SOCIO",
      arquivo: new File(
        ["documento"],
        "documento.pdf",
        {
          type: "application/pdf",
        },
      ),
    },
  ];
}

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
        name: "Envie os documentos",
      }),
    ).toBeInTheDocument();

    const documents = createDocuments();

    await user.upload(
      screen.getByLabelText("Cartão CNPJ"),
      documents[0].arquivo,
    );

    await user.upload(
      screen.getByLabelText("Contrato social"),
      documents[1].arquivo,
    );

    await user.upload(
      screen.getByLabelText(
        "Comprovante de endereço",
      ),
      documents[2].arquivo,
    );

    await user.upload(
      screen.getByLabelText("Documento do sócio"),
      documents[3].arquivo,
    );

    await user.click(
      screen.getByRole("button", {
        name: "Enviar documentos",
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Acompanhe seu cadastro",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByText("Em análise"),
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
    ).toHaveAttribute("aria-valuenow", "40");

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