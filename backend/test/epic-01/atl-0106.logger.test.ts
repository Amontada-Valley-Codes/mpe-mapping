import { Controller, Get, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  FastifyAdapter,
  NestFastifyApplication,
} from "@nestjs/platform-fastify";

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