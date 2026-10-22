// @vitest-environment jsdom
import { createElement } from "react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GestorRegistrationForm } from "@/features/registration/components/GestorRegistrationForm";
import { CompanyRegistrationForm } from "@/features/registration/components/CompanyRegistrationForm";
import { safeCompanyDraft } from "@/features/registration/company-draft";
const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
  gestor: vi.fn(),
  company: vi.fn(),
  payment: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
}));
vi.mock("@/features/registration/gestor-api", () => ({
  submitGestorRegistration: mocks.gestor,
}));
vi.mock("@/features/registration/api", () => ({
  submitRegistration: mocks.company,
}));
vi.mock("@/features/billing/api", () => ({ beginCheckout: mocks.payment }));
function mount(component: typeof GestorRegistrationForm) {
  return render(
    createElement(
      QueryClientProvider,
      {
        client: new QueryClient({
          defaultOptions: { mutations: { retry: false } },
        }),
      },
      createElement(component),
    ),
  );
}
function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label, { exact: true }), {
    target: { value },
  });
}
async function next() {
  fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
}
beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  mocks.gestor.mockResolvedValue({ success: true });
  mocks.company.mockResolvedValue({ id: "demo", status: "validado" });
  mocks.payment.mockResolvedValue({ status: "demo_confirmed" });
});
afterEach(cleanup);
describe("Cadastro Gestor Público", () => {
  it("mostra erros por campo sem enviar dados inválidos", async () => {
    mount(GestorRegistrationForm);
    fireEvent.click(
      screen.getByRole("button", { name: "Continuar para o pagamento" }),
    );
    await screen.findByText("Informe o órgão ou instituição.");
    expect(screen.getAllByRole("alert").length).toBeGreaterThanOrEqual(4);
    expect(mocks.gestor).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("CNPJ")).toBeNull();
    expect(screen.queryByLabelText("Cargo")).toBeNull();
  });
  it("cria o acesso só depois do pagamento e leva ao painel do Gestor", async () => {
    mount(GestorRegistrationForm);
    fill("Nome completo", "Gestora Teste");
    fill("E-mail institucional", "gestora@example.com");
    fill("Órgão ou instituição", "Secretaria Municipal");
    fill("Senha", "AtlasTeste1!");
    fill("Confirmar senha", "AtlasTeste1!");
    fireEvent.click(
      screen.getByRole("button", { name: "Continuar para o pagamento" }),
    );
    await screen.findByText("Plano e pagamento");
    expect(mocks.gestor).not.toHaveBeenCalled();
    const pay = screen.getByRole("button", { name: /Gerar Pix de/ });
    expect((pay as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(pay);
    const link = await screen.findByRole("link", { name: "Abrir o painel" });
    expect(link.getAttribute("href")).toBe("/gestor/dashboard");
    expect([...mocks.gestor.mock.calls[0][1].keys()]).toHaveLength(5);
  });
});
describe("Cadastro Empresa", () => {
  it("protege o rascunho de senhas, documentos e estados de aprovação", () => {
    expect(
      safeCompanyDraft({
        email: "teste@example.com",
        senha: "secret",
        confirmarSenha: "secret",
        file: "content",
        paid: true,
        status: "validado",
      }),
    ).toEqual({ email: "teste@example.com" });
  });
  it("só conclui após validação e confirmação do pagamento", async () => {
    mount(CompanyRegistrationForm);
    fill("Nome do responsável", "Pessoa Teste");
    fill("E-mail", "empresa@example.com");
    fill("Senha", "AtlasTeste1!");
    fill("Confirmar senha", "AtlasTeste1!");
    await next();
    await screen.findByText("Dados da empresa");
    fill("CNPJ", "11.222.333/0001-81");
    fill("Razão social", "Empresa Teste");
    fill("Telefone com DDD", "85999999999");
    await next();
    await screen.findByText("Perfil da empresa");
    fill("Área de atuação", "Tecnologia");
    fill("O que a empresa faz", "Desenvolvimento de software");
    fill("CNAEs", "6201501");
    fill("Município", "Fortaleza");
    await next();
    await screen.findByText("Documento da empresa");
    fireEvent.click(
      screen.getByRole("button", { name: "Enviar para verificação" }),
    );
    await screen.findByText("Selecione o documento da empresa.");
    fireEvent.change(screen.getByLabelText("Escolher arquivo"), {
      target: {
        files: [new File(["test"], "teste.pdf", { type: "application/pdf" })],
      },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Enviar para verificação" }),
    );
    await screen.findByText(
      "Está tudo certo. Agora é só escolher a forma de pagamento.",
    );
    expect(mocks.payment).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Ir para o pagamento" }),
    );
    await screen.findByText("Plano e pagamento");
    expect(screen.queryByText("Ver minhas oportunidades")).toBeNull();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: /Gerar Pix de/ }));
    await screen.findByText("Sua empresa está pronta para usar o Atlas");
    expect(
      screen
        .getByRole("link", { name: "Ver minhas oportunidades" })
        .getAttribute("href"),
    ).toBe("/empresa/dashboard");
    expect(mocks.payment).toHaveBeenCalledWith("pix");
    expect(localStorage.getItem("atlas-company-draft-v1")).toBeNull();
  });
});

it("preserva as duas metades do cadastro e alterna os perfis sem perder campos", async () => {
  const { Registration } =
    await import("@/features/registration/components/Registration");
  const view = render(
    createElement(
      QueryClientProvider,
      { client: new QueryClient() },
      createElement(Registration, {}),
    ),
  );
  expect(view.container.querySelector(".signup-shell")).not.toBeNull();
  expect(view.container.querySelector(".signup-intro")).not.toBeNull();
  expect(
    view.container
      .querySelector(".signup-form-gestor.active")
      ?.getAttribute("aria-hidden"),
  ).toBe("false");
  fill("Nome completo", "Gestora Teste");
  fireEvent.click(screen.getByRole("button", { name: "Empresa" }));
  expect(
    view.container.querySelector(".signup-shell.is-company"),
  ).not.toBeNull();
  expect(
    view.container.querySelector(".signup-form-empresa.active"),
  ).not.toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Gestor Público" }));
  expect(
    (screen.getByLabelText("Nome completo") as HTMLInputElement).value,
  ).toBe("Gestora Teste");
});
