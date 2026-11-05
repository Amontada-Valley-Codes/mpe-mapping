// @vitest-environment jsdom
import { act, createElement, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ calls: [] as string[] }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: (to: string) => nav.calls.push(`push:${to}`),
    replace: (to: string) => nav.calls.push(`replace:${to}`),
  }),
  usePathname: () => "/gestor/mapa",
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("@/features/analytics/hooks/useGestorData", () => {
  const pending = {
    isPending: true,
    isError: false,
    data: undefined,
    error: null,
    refetch: () => {},
  };
  return { useGestorQuery: () => pending, useAvailableYears: () => pending };
});

import { GestorFiltersProvider } from "@/features/analytics/components/GestorFiltersContext";
import { MunicipalitySummary } from "@/features/analytics/components/gestor/MunicipalitySummary";

const city = {
  ibge: "2300200",
  code: "004",
  label: "Acaraú",
  data: { value: 1000, mpeValue: 500, share: 50, known: 96, reliable: true },
};

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  nav.calls.length = 0;
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Ver análise completa", () => {
  it("navega para o dashboard no primeiro clique: o push é a última navegação", () => {
    act(() =>
      root.render(
        createElement(
          GestorFiltersProvider,
          // O filho vai no 3º argumento (regra react/no-children-prop); o tipo das props
          // exige `children`, que o createElement preenche com esse argumento.
          { municipioPrincipal: "" } as ComponentProps<typeof GestorFiltersProvider>,
          createElement(MunicipalitySummary, {
            city,
            period: { municipality: "", startYear: 2025, endYear: 2025 },
            onClose: () => {},
          }),
        ),
      ),
    );
    const button = [...container.querySelectorAll("button")].find(
      (b) => b.textContent === "Ver análise completa",
    );
    expect(button).toBeDefined();
    act(() => button!.click());
    // Antes da correção, a gravação do filtro na URL vinha depois do push e
    // trazia a página de volta para o mapa (era preciso clicar duas vezes).
    expect(nav.calls.at(-1)).toBe("push:/gestor/dashboard");
    // E o filtro já está com a cidade escolhida quando o dashboard abrir.
    expect(nav.calls.some((c) => c.includes("municipio=004"))).toBe(true);
  });
});
