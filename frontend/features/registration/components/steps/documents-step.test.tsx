import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DocumentsStep } from "@/features/registration/components/steps/documents-step";

function createFile(name: string): File {
  return new File(["conteudo-do-documento"], name, {
    type: "application/pdf",
  });
}

describe("DocumentsStep", () => {
  it("renderiza os quatro documentos obrigatórios", () => {
    render(
      <DocumentsStep
        submitting={false}
        onBack={vi.fn()}
        onContinue={vi.fn()}
      />,
    );

    expect(screen.getByLabelText("Cartão CNPJ")).toBeInTheDocument();

    expect(screen.getByLabelText("Contrato social")).toBeInTheDocument();

    expect(
      screen.getByLabelText("Comprovante de endereço"),
    ).toBeInTheDocument();

    expect(screen.getByLabelText("Documento do sócio")).toBeInTheDocument();
  });

  it("exige todos os documentos e foca o primeiro", async () => {
    const user = userEvent.setup();

    render(
      <DocumentsStep
        submitting={false}
        onBack={vi.fn()}
        onContinue={vi.fn()}
      />,
    );

    await user.click(
      screen.getByRole("button", {
        name: "Enviar documentos",
      }),
    );

    expect(
      await screen.findAllByText("Selecione este documento."),
    ).toHaveLength(4);

    expect(screen.getByLabelText("Cartão CNPJ")).toHaveFocus();
  });

  it("rejeita um formato não permitido", async () => {
    render(
      <DocumentsStep
        submitting={false}
        onBack={vi.fn()}
        onContinue={vi.fn()}
      />,
    );

    const invalidFile = new File(["arquivo-invalido"], "documento.txt", {
      type: "text/plain",
    });

    fireEvent.change(screen.getByLabelText("Cartão CNPJ"), {
      target: {
        files: [invalidFile],
      },
    });

    expect(
      await screen.findByText("Envie um arquivo PDF, JPEG ou PNG."),
    ).toBeInTheDocument();
  });

  it("envia os quatro arquivos válidos", async () => {
    const user = userEvent.setup();
    const onContinue = vi.fn().mockResolvedValue(undefined);

    render(
      <DocumentsStep
        submitting={false}
        onBack={vi.fn()}
        onContinue={onContinue}
      />,
    );

    await user.upload(
      screen.getByLabelText("Cartão CNPJ"),
      createFile("cartao-cnpj.pdf"),
    );

    await user.upload(
      screen.getByLabelText("Contrato social"),
      createFile("contrato-social.pdf"),
    );

    await user.upload(
      screen.getByLabelText("Comprovante de endereço"),
      createFile("comprovante-endereco.pdf"),
    );

    await user.upload(
      screen.getByLabelText("Documento do sócio"),
      createFile("documento-socio.pdf"),
    );

    await user.click(
      screen.getByRole("button", {
        name: "Enviar documentos",
      }),
    );

    await waitFor(() => {
      expect(onContinue).toHaveBeenCalledOnce();
    });

    const submittedDocuments = onContinue.mock.calls[0][0];

    expect(submittedDocuments).toHaveLength(4);
    expect(submittedDocuments[0].tipo).toBe("CARTAO_CNPJ");
    expect(submittedDocuments[0].arquivo).toBeInstanceOf(File);
  });

  it("solicita o retorno pelo gateway", async () => {
    const user = userEvent.setup();
    const onBack = vi.fn().mockResolvedValue(undefined);

    render(
      <DocumentsStep submitting={false} onBack={onBack} onContinue={vi.fn()} />,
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

  it("bloqueia as ações durante o envio", () => {
    render(<DocumentsStep submitting onBack={vi.fn()} onContinue={vi.fn()} />);

    expect(
      screen.getByRole("button", {
        name: "Voltar",
      }),
    ).toBeDisabled();

    expect(
      screen.getByRole("button", {
        name: "Enviando...",
      }),
    ).toBeDisabled();

    expect(screen.getByLabelText("Cartão CNPJ")).toBeDisabled();
  });
});
    