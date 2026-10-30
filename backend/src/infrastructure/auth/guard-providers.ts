import type { Provider } from '@nestjs/common';
import {
  ACCESS_TOKEN_VERIFIER,
  UNIT_OF_WORK,
} from '../../application/auth/auth.tokens';
import { PrismaUnitOfWork } from '../database/prisma/prisma-unit-of-work';
import { AuthGuard } from './guards/auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { JwtAccessTokenVerifier } from './jwt-access-token-verifier';

/** O que um módulo precisa para usar AuthGuard e RolesGuard. */
export const GUARD_PROVIDERS: Provider[] = [
  AuthGuard,
  RolesGuard,
  { provide: UNIT_OF_WORK, useExisting: PrismaUnitOfWork },
  { provide: ACCESS_TOKEN_VERIFIER, useClass: JwtAccessTokenVerifier },
];
