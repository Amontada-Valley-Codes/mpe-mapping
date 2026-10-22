import Fastify from "fastify";
import fastifyHelmet from "@fastify/helmet";

describe("ATL-0107 — Helmet", () => {
  async function createApp(isProduction: boolean) {
    const app = Fastify();

    await app.register(fastifyHelmet, {
      strictTransportSecurity: isProduction
        ? {
            maxAge: 31_536_000,
            includeSubDomains: true,
            preload: false,
          }
        : false,
    });

    app.get("/health", async () => {
      return {
        status: "ok",
      };
    });

    await app.ready();

    return app;
  }

  afterEach(async () => {
    // Ensure that all Fastify instances are closed after each test
  });

  it("não deve emitir X-Powered-By", async () => {
    const app = await createApp(false);

    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.headers["x-powered-by"]).toBeUndefined();

    await app.close();
  });

  it("deve emitir X-Content-Type-Options", async () => {
    const app = await createApp(false);

    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.headers["x-content-type-options"]).toBe("nosniff");

    await app.close();
  });

  it("deve emitir Content-Security-Policy", async () => {
    const app = await createApp(false);

    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.headers["content-security-policy"]).toBeDefined();

    await app.close();
  });

  it("não deve emitir HSTS em desenvolvimento", async () => {
    const app = await createApp(false);

    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(
      response.headers["strict-transport-security"],
    ).toBeUndefined();

    await app.close();
  });

  it("deve emitir HSTS em produção", async () => {
    const app = await createApp(true);

    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.headers["strict-transport-security"]).toBe(
      "max-age=31536000; includeSubDomains",
    );

    await app.close();
  });

  it("deve continuar respondendo JSON normalmente", async () => {
    const app = await createApp(false);

    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("application/json");

    expect(response.json()).toEqual({
      status: "ok",
    });

    await app.close();
  });
});