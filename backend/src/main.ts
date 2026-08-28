import { randomUUID } from "node:crypto";
import { NestFactory } from "@nestjs/core";
import {FastifyAdapter,NestFastifyApplication} from "@nestjs/platform-fastify";
import { AppModule } from "./app.module";
import type { IncomingMessage } from "node:http";

const safeRequestId = /^[A-Za-z0-9._-]{8,100}$/;

export async function createApplication(): Promise<NestFastifyApplication> {
  const adapter = new FastifyAdapter({
    trustProxy: true, 
    bodyLimit: 1024 * 1024, 
    genReqId(request:IncomingMessage) {
      const received = request.headers["x-request-id"];
      return typeof received === "string" && safeRequestId.test(received)
        ? received
        : randomUUID();
    },
  });

  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    adapter,
    { bufferLogs: true },
  );

  app.enableShutdownHooks();

  return app;
}

async function bootstrap() {
  const app = await createApplication();
  const port = Number(process.env.PORT ?? 3001);
  await app.listen({ port, host: "0.0.0.0" });
}

if (process.env.NODE_ENV !== "test") {
  void bootstrap();
}