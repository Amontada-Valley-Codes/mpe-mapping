import {
  Controller,
  Get,
  HttpStatus,
  Res,
} from "@nestjs/common";
import type { FastifyReply } from "fastify";

import {
  HealthResponse,
  HealthService,
} from "./health.service";

@Controller("health")
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  async check(
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<HealthResponse> {
    const result = await this.healthService.check();

    reply.code(
      result.status === "ok"
        ? HttpStatus.OK
        : HttpStatus.SERVICE_UNAVAILABLE,
    );

    return result;
  }
}