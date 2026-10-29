import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { ThrottlerModule } from '@nestjs/throttler';

import { AppController } from './app.controller';
import { AppService } from './app.service';

import { logCompacto, logRedaction } from './config/log-redaction';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';

import { DatabaseModule } from './infrastructure/database/database.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './presentation/auth/auth.module';
import { DashboardModule } from './presentation/dashboard/dashboard.module';

import { PingController } from './health/ping.controller';

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level:
          process.env.NODE_ENV === 'production'
            ? 'info'
            : 'debug',
        redact: logRedaction,
        ...logCompacto,
      },
    }),

    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 5,
      },
    ]),

    DatabaseModule,
    HealthModule,
    AuthModule,
    DashboardModule,
  ],

  controllers: [
    AppController,
    PingController,
  ],

  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule {}