import {
  act,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { LoginForm } from "@/features/auth/components/login-form";
import type {
  AuthRole,
  AuthStatus,
  AuthUser,
} from "@/features/auth/types/auth";

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  authState: {
    error: null as string | null,
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: mocks.replace,
    refresh: mocks.refresh,
  }),
}));

vi.mock("@/features/auth/context/auth-context", () => ({
  useAuth: () => ({
    login: mocks.login,
    error: mocks.authState.error,
  }),
}));

function criarUsuario(
  perfil: AuthRole,
  status: AuthStatus = "ATIVO",
): AuthUser {
  return {
    id: "usuario-teste",
    nome: "Usuário Teste",
    email: "usuario@atlas.local",
    perfil,
    status,
    permissoes: [],
  };
}

function criarPromessaControlada<T>() {
  let resolver!: (value: T) => void;

  const promise = new Promise<T>((resolve) => {
    resolver = resolve;
  });

  return {
    promise,
    resolver,
  };
}

async function preencherFormulario() {
  const user = userEvent.setup();

  await user.type(
    screen.getByLabelText("E-mail"),
    "empresa@atlas.local",
  );

  await user.type(
    screen.getByLabelText("Senha"),
    "Atlas123!",
  );

  return user;
}

describe("LoginForm", () => {
  beforeEach(() => {
    mocks.login.mockReset();
    mocks.replace.mockReset();
    mocks.refresh.mockReset();
    mocks.authState.error = null;
  });

  it("valida os campos antes de enviar", async () => {
    const user = userEvent.setup();

    render(<LoginForm />);

    await user.click(
      screen.getByRole("button", { name: "Entrar" }),
    );

    expect(
      await screen.findByText("Informe seu e-mail."),
    ).toBeInTheDocument();

    expect(
      await screen.findByText(
        "A senha deve possuir pelo menos 8 caracteres.",
      ),
    ).toBeInTheDocument();

    expect(mocks.login).not.toHaveBeenCalled();
  });

  it.each([
    ["ADMIN", "/admin/analises"],
    ["EMPRESA", "/empresa/dashboard"],
  ] satisfies Array<[AuthRole, string]>)(
    "redireciona o perfil %s para %s",
    async (perfil, destino) => {
      mocks.login.mockResolvedValue(
        criarUsuario(perfil),
      );

      render(<LoginForm />);

      const user = await preencherFormulario();

      await user.click(
        screen.getByRole("button", { name: "Entrar" }),
      );

      await waitFor(() => {
        expect(mocks.replace).toHaveBeenCalledWith(destino);
      });

      expect(mocks.refresh).toHaveBeenCalledOnce();
    },
  );

  it("direciona empresa pendente para o cadastro", async () => {
    mocks.login.mockResolvedValue(
      criarUsuario("EMPRESA", "PENDENTE"),
    );

    render(<LoginForm />);

    const user = await preencherFormulario();

    await user.click(
      screen.getByRole("button", { name: "Entrar" }),
    );

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith("/cadastro");
    });
  });

  it("impede dois envios simultâneos", async () => {
    const requisicao = criarPromessaControlada<AuthUser>();

    mocks.login.mockReturnValue(requisicao.promise);

    render(<LoginForm />);

    const user = await preencherFormulario();
    const button = screen.getByRole("button", {
      name: "Entrar",
    });

    await user.click(button);
    await user.click(button);

    expect(mocks.login).toHaveBeenCalledOnce();

    await act(async () => {
      requisicao.resolver(criarUsuario("EMPRESA"));
      await requisicao.promise;
    });

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith(
        "/empresa/dashboard",
      );
    });
  });

  it("exibe a mensagem de autenticação", () => {
    mocks.authState.error = "E-mail ou senha inválidos.";

    render(<LoginForm />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "E-mail ou senha inválidos.",
    );
  });

  it("não grava credenciais ou tokens no storage", async () => {
    const storageSpy = vi.spyOn(
      Storage.prototype,
      "setItem",
    );

    mocks.login.mockResolvedValue(
      criarUsuario("EMPRESA"),
    );

    render(<LoginForm />);

    const user = await preencherFormulario();

    await user.click(
      screen.getByRole("button", { name: "Entrar" }),
    );

    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith(
        "/empresa/dashboard",
      );
    });

    expect(storageSpy).not.toHaveBeenCalled();
  });
});