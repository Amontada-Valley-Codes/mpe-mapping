import { loadEnv } from "../../src/config/env";
import { describe, expect, it } from "@jest/globals";

function validEnv(overrides: Partial<NodeJS.ProcessEnv> = {}) {
  return {
    NODE_ENV: "test",
    PORT: "3001",
    DATABASE_URL: "postgresql://user:pass@localhost:5432/db",

    FRONTEND_ORIGINS:
      "http://localhost:3000,http://localhost:4000",

    JWT_SECRET: "a".repeat(32),
    COOKIE_SECRET: "b".repeat(32),
    COOKIE_SAME_SITE: "lax",

    SUPABASE_URL: "https://exemplo.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "chave-servico",
    STORAGE_BUCKET_PRIVATE: "bucket-privado",

    LOG_LEVEL: "info",

    MPE_MAPPING_API_URL: "https://api-teste.local",
    MPE_MAPPING_API_TIMEOUT_MS: "15000",

    UNSUBSCRIBE_SECRET: "c".repeat(32),

    ...overrides,
  } as NodeJS.ProcessEnv;
}

describe("ATL-0102 — loadEnv com Zod", () => {
  it("carrega configuração válida com sucesso", () => {
    const env = loadEnv(validEnv());

    expect(env.PORT).toBe(3001);

    expect(env.DATABASE_URL).toBe(
      "postgresql://user:pass@localhost:5432/db",
    );

    expect(env.MPE_MAPPING_API_URL).toBe(
      "https://api-teste.local",
    );

    expect(env.MPE_MAPPING_API_TIMEOUT_MS).toBe(15000);
  });

  it("devolve uma configuração imutável (congelada)", () => {
    const env = loadEnv(validEnv());

    expect(Object.isFrozen(env)).toBe(true);
  });

  it("DATABASE_URL ausente usa o comportamento opcional definido no schema", () => {
    const env = validEnv();

    delete (env as Record<string, unknown>).DATABASE_URL;

    expect(() => loadEnv(env)).not.toThrow();

    expect(
      loadEnv(env).DATABASE_URL,
    ).toBeUndefined();
  });

  it("falha quando JWT_SECRET tem menos de 32 caracteres", () => {
    const env = validEnv({
      JWT_SECRET: "curto",
    });

    expect(
      () => loadEnv(env),
    ).toThrow(/JWT_SECRET/);
  });

  it("falha quando COOKIE_SECRET tem menos de 32 caracteres", () => {
    const env = validEnv({
      COOKIE_SECRET: "curto",
    });

    expect(
      () => loadEnv(env),
    ).toThrow(/COOKIE_SECRET/);
  });

  it("falha quando PORT não é um número válido", () => {
    const env = validEnv({
      PORT: "abc",
    });

    expect(
      () => loadEnv(env),
    ).toThrow(/PORT/);
  });

  it("transforma FRONTEND_ORIGINS separado por vírgula em uma lista", () => {
    const env = loadEnv(validEnv());

    expect(
      env.FRONTEND_ORIGINS,
    ).toEqual([
      "http://localhost:3000",
      "http://localhost:4000",
    ]);
  });

  it("usa http://localhost:3000 como padrão quando FRONTEND_ORIGINS não é definido", () => {
    const env = validEnv();

    delete (
      env as Record<string, unknown>
    ).FRONTEND_ORIGINS;

    expect(
      loadEnv(env).FRONTEND_ORIGINS,
    ).toEqual([
      "http://localhost:3000",
    ]);
  });

  it("mensagem de erro não contém valores sensíveis, só os nomes dos campos", () => {
    const env = validEnv({
      JWT_SECRET: "curto",

      COOKIE_SECRET:
        "b".repeat(32) +
        "-senha-secreta",
    });

    try {
      loadEnv(env);

      throw new Error(
        "deveria ter lançado erro",
      );
    } catch (error) {
      const message =
        (error as Error).message;

      expect(
        message,
      ).toContain("JWT_SECRET");

      expect(
        message,
      ).not.toContain("curto");

      expect(
        message,
      ).not.toContain(
        "senha-secreta",
      );
    }
  });

  it("não devolve variáveis desconhecidas no objeto final", () => {
    const env = loadEnv(
      validEnv({
        ALGUMA_VARIAVEL_DESCONHECIDA:
          "valor",
      } as never),
    );

    expect(
      (
        env as Record<
          string,
          unknown
        >
      ).ALGUMA_VARIAVEL_DESCONHECIDA,
    ).toBeUndefined();
  });
});