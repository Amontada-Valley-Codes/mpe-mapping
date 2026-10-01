import { Injectable } from "@nestjs/common";
import { PrismaService } from "../infrastructure/database/prisma/prisma.service";

export interface HealthResponse {
  service: "atlas";
  status: "ok" | "degraded";
  checks: {
    database: "up" | "down";
  };
  timestamp: string;
}

@Injectable()
export class HealthService {
  private readonly timeoutMs = 5000;

  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthResponse> {
    const timestamp = new Date().toISOString();

    try {
      await this.withTimeout(
        this.prisma.checkConnection(),
        this.timeoutMs,
      );

      return {
        service: "atlas",
        status: "ok",
        checks: {
          database: "up",
        },
        timestamp,
      };
    } catch {
      return {
        service: "atlas",
        status: "degraded",
        checks: {
          database: "down",
        },
        timestamp,
      };
    }
  }

  private async withTimeout<T>(
    promise: Promise<T>,
    timeoutMs: number,
  ): Promise<T> {
    let timer: NodeJS.Timeout | undefined;

    try {
      return await Promise.race([
        promise,
        new Promise<T>((_, reject) => {
          timer = setTimeout(() => {
            reject(new Error("Health check timeout"));
          }, timeoutMs);
        }),
      ]);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }
}