import { Controller, Get, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  FastifyAdapter,
  NestFastifyApplication,
} from "@nestjs/platform-fastify";
import { createServer } from "node:http";
import { Writable } from "node:stream";
import pinoHttp from "pino-http";
import { logCompacto, logRedaction } from "../../src/config/log-redaction";

@Controller()
class TestController {
  @Get("/")
  root() {
    return { ok: true };
  }

  @Get("/erro")
  erro() {
    throw new Error("erro interno");
  }

  @Get("/health")
  health() {
    return { status: "ok" };
  }
}

@Module({
  controllers: [TestController],
})
class TestModule {}

describe("ATL-0106 - Logger seguro", () => {
  let app: NestFastifyApplication;

  beforeAll(async () => {
    app = await NestFactory.create<NestFastifyApplication>(
      TestModule,
      new FastifyAdapter(),
    );

    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("deve responder normalmente", async () => {
    const response = await app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method: "GET",
        url: "/",
      });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ok: true });
  });

  it("deve responder 500 no erro interno", async () => {
    const response = await app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method: "GET",
        url: "/erro",
      });

    expect(response.statusCode).toBe(500);
  });

  it("deve responder o health check", async () => {
    const response = await app
      .getHttpAdapter()
      .getInstance()
      .inject({
        method: "GET",
        url: "/health",
      });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
  });
});

describe("ATL-0106 - Log sem credenciais", () => {
  it("não grava cookie, Authorization, token CSRF nem set-cookie", async () => {
    const linhas: string[] = [];
    const destino = new Writable({
      write(chunk, _encoding, done) {
        linhas.push(String(chunk));
        done();
      },
    });
    const logger = pinoHttp({ redact: logRedaction, ...logCompacto }, destino);

    const servidor = createServer((req, res) => {
      logger(req, res);
      res.setHeader("set-cookie", "access_token=SEGREDO-SAIDA; HttpOnly");
      res.end("ok");
    });
    await new Promise<void>((resolve) => servidor.listen(0, resolve));
    const { port } = servidor.address() as { port: number };

    try {
      const resposta = await fetch(`http://127.0.0.1:${port}/x`, {
        headers: {
          cookie: "access_token=SEGREDO-ENTRADA; refresh_token=SEGREDO-REFRESH",
          authorization: "Bearer SEGREDO-BEARER",
          "x-csrf-token": "SEGREDO-CSRF",
        },
      });
      await resposta.text();
      await new Promise((resolve) => setTimeout(resolve, 50));
    } finally {
      servidor.close();
    }

    const saida = linhas.join("");
    expect(saida).toContain('"statusCode":200');
    expect(saida).not.toContain("SEGREDO");
    expect(saida).toContain("GET /x 200");
    expect(saida).not.toContain('"headers"');
  });
});
