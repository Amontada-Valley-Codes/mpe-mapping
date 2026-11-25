// @vitest-environment jsdom
import { createElement } from "react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CompanyRegistrationForm } from "@/features/registration/components/CompanyRegistrationForm";
import { safeCompanyDraft } from "@/features/registration/company-draft";
const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
  company: vi.fn(),
  payment: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
}));
vi.mock("@/features/registration/api", () => ({
  submitRegistration: mocks.company,
}));
vi.mock("@/features/billing/api", () => ({ beginCheckout: mocks.payment }));
vi.mock("@/features/analytics/api/live", () => ({
  getMunicipalities: async () => ({ ok: true, data: { data: { elements: [] } } }),
}));
vi.mock("@/features/cadastro-gratis/api", () => ({ signUpFree: vi.fn() }));
// Cadastro real de empresa (servidor): aqui só o modo de exemplo é testado.
vi.mock("@/features/registration/cadastro-empresa", () => ({
  iniciarCadastroEmpresa: vi.fn(),
  statusCadastroEmpresa: vi.fn(async () => ({ ok: false, message: "" })),
  confirmarDadosEmpresa: vi.fn(),
  enviarDocumentoEmpresa: vi.fn(),
}));
function mount(component: typeof CompanyRegistrationForm) {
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
  mocks.company.mockResolvedValue({ id: "demo", status: "validado" });
  mocks.payment.mockResolvedValue({ status: "demo_confirmed" });
});
afterEach(cleanup);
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

async function mountRegistration(chooseFirst: boolean) {
  const { Registration } =
    await import("@/features/registration/components/Registration");
  return render(
    createElement(
      QueryClientProvider,
      { client: new QueryClient() },
      createElement(Registration, { chooseFirst }),
    ),
  );
}
function choose(name: RegExp) {
  fireEvent.click(screen.getByRole("radio", { name }));
  // O botão diz para onde vai: "Continuar como gestor", "...com a conta grátis".
  fireEvent.click(screen.getByRole("button", { name: /^Continuar (como|com a)/ }));
}

it("link que já diz o plano vai direto ao formulário, sem caixa de alertas", async () => {
  await mountRegistration(false);
  expect(screen.queryByRole("heading", { name: "Como você vai usar o Atlas?" })).toBeNull();
  expect(screen.getByRole("heading", { name: "Criar conta grátis" })).toBeTruthy();
  // O cadastro não pede consentimento de e-mail (nem newsletter nem alertas).
  expect(screen.queryByText(/newsletter/i)).toBeNull();
  expect(screen.queryByRole("checkbox", { name: /alertas/ })).toBeNull();
  expect(screen.getByText("Seu município")).toBeTruthy();
});

it("em /cadastro a pessoa escolhe antes; trocar de opção não perde campos", async () => {
  const view = await mountRegistration(true);
  expect(screen.getByRole("heading", { name: "Como você vai usar o Atlas?" })).toBeTruthy();
  expect(screen.getAllByRole("radio")).toHaveLength(3);
  // O preço aparece no cartão da opção (e no resumo do formulário, ainda escondido).
  expect(
    screen.getByRole("radio", { name: /Acompanhar meu município/ }).closest("label")
      ?.textContent,
  ).toContain("Grátis");
  // O formulário ainda não aparece.
  expect(screen.queryByRole("heading", { name: "Criar conta grátis" })).toBeNull();

  choose(/Sou gestor público/);
  expect(screen.getByRole("heading", { name: "Criar conta de gestor" })).toBeTruthy();
  // O Gestor vê todos os municípios: escolher o seu é opcional.
  expect(screen.getByText("Seu município (opcional)")).toBeTruthy();
  expect(view.container.querySelector(".signup-shell.is-company")).toBeNull();

  fireEvent.click(screen.getAllByRole("button", { name: /Trocar/ })[0]);
  choose(/Tenho uma empresa/);
  expect(view.container.querySelector(".signup-shell.is-company")).not.toBeNull();
  expect(view.container.querySelector(".signup-form-empresa.active")).not.toBeNull();
  fill("Nome do responsável", "Pessoa Teste");

  fireEvent.click(screen.getAllByRole("button", { name: /Trocar/ })[0]);
  choose(/Acompanhar meu município/);
  fireEvent.click(screen.getAllByRole("button", { name: /Trocar/ })[0]);
  choose(/Tenho uma empresa/);
  expect(
    (screen.getByLabelText("Nome do responsável") as HTMLInputElement).value,
  ).toBe("Pessoa Teste");
});
