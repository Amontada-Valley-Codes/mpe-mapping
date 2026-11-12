// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import { combina, semAcento, usePaged } from "@/shared/components/ListControls";

afterEach(cleanup);

const itens = Array.from({ length: 45 }, (_, i) => i + 1);

describe("usePaged", () => {
  it("fatia em páginas e anda entre elas", () => {
    const { result } = renderHook(() => usePaged(itens, 20, ""));
    expect(result.current.pages).toBe(3);
    expect(result.current.items).toEqual(itens.slice(0, 20));

    act(() => result.current.setPage(3));
    expect(result.current.items).toEqual([41, 42, 43, 44, 45]);
    expect(result.current.start).toBe(40);
  });

  it("volta para a página 1 quando a busca muda", () => {
    const { result, rerender } = renderHook(
      ({ q }) => usePaged(itens, 20, q),
      { initialProps: { q: "" } },
    );
    act(() => result.current.setPage(2));
    expect(result.current.page).toBe(2);

    rerender({ q: "abc" });
    expect(result.current.page).toBe(1);
  });

  it("não passa da última página quando a lista encolhe", () => {
    const { result, rerender } = renderHook(
      ({ lista }) => usePaged(lista, 20, ""),
      { initialProps: { lista: itens } },
    );
    act(() => result.current.setPage(3));
    rerender({ lista: itens.slice(0, 25) });
    expect(result.current.page).toBe(2);
    expect(result.current.items).toEqual([21, 22, 23, 24, 25]);
  });

  it("trocar linhas por página refaz as páginas e volta para a primeira", () => {
    const { result } = renderHook(() => usePaged(itens, 20, ""));
    act(() => result.current.setPage(2));
    act(() => result.current.setSize(10));
    expect(result.current.size).toBe(10);
    expect(result.current.pages).toBe(5);
    expect(result.current.page).toBe(1);
    expect(result.current.items).toEqual(itens.slice(0, 10));
  });

  it("lista vazia tem uma página e nenhum item", () => {
    const { result } = renderHook(() => usePaged([], 20, ""));
    expect(result.current.pages).toBe(1);
    expect(result.current.items).toEqual([]);
  });
});

describe("semAcento", () => {
  it("acha São Gonçalo digitando sem acento", () => {
    expect(semAcento("São Gonçalo do Amarante").includes(semAcento("sao goncalo"))).toBe(true);
  });
});

describe("combina", () => {
  it("aceita as palavras em qualquer ordem e ignora espaços sobrando", () => {
    const texto = "Secretaria Municipal da Saúde Sobral";
    expect(combina(texto, "sobral saude")).toBe(true);
    expect(combina(texto, "  saúde   sobral ")).toBe(true);
    expect(combina(texto, "sobral educacao")).toBe(false);
  });
});
