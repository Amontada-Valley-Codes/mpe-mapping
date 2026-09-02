import type {
  Prisma,
} from "../../../generated/prisma/client";

import type { PrismaService } from "./prisma.service";

export type PrismaDatabaseClient =
  | PrismaService
  | Prisma.TransactionClient;